import { randomBytes, randomUUID } from 'node:crypto';
import { google } from 'googleapis';
import { env } from '../config/env.js';
import { CalendarConnection } from '../models/CalendarConnection.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { getCurrentSchedule } from './scheduleView.service.js';
import { decryptTokens, encryptTokens, hashSecret } from './calendarCrypto.js';
import { scheduleCalendarEvents, reconcileCalendarEvents } from './calendarEvents.js';

const scope = 'https://www.googleapis.com/auth/calendar.app.created';
const leaseAvailable = (now) => ({
  $or: [{ leaseUntil: { $exists: false } }, { leaseUntil: { $lte: now } }],
});
const activeLease = (connection) => ({
  _id: connection._id,
  leaseId: connection.leaseId,
  leaseUntil: { $gt: new Date() },
});
const changedConnection = () => new AppError(409, 'This connection changed. Reload My schedule');
export const calendarConfigured = () =>
  Boolean(
    env.GOOGLE_CLIENT_ID &&
    env.GOOGLE_CLIENT_SECRET &&
    env.GOOGLE_REDIRECT_URI &&
    env.CALENDAR_ENCRYPTION_KEY,
  );

function oauthClient() {
  if (!calendarConfigured())
    throw new AppError(409, 'Google Calendar is not configured. Contact the Administrator');
  return new google.auth.OAuth2({
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    redirectUri: env.GOOGLE_REDIRECT_URI,
    transporterOptions: { timeout: 15_000 },
  });
}

export async function calendarStatus(studentId) {
  const connection = await CalendarConnection.findOne({ student: studentId });
  return {
    configured: calendarConfigured(),
    connected: Boolean(connection?.connectedAt),
    lastSyncedAt: connection?.lastSyncedAt ?? null,
    syncedSchedule: connection?.syncedSchedule ? String(connection.syncedSchedule) : null,
    syncedVersion: connection?.syncedVersion ?? null,
  };
}

// REQ-116: start through the authenticated API so the originating tab chooses the student.
export async function beginCalendarAuthorization(user) {
  const oauth = oauthClient();
  const state = randomBytes(32).toString('hex');
  const browser = randomBytes(32).toString('hex');
  const now = new Date();
  try {
    await CalendarConnection.findOneAndUpdate(
      { student: user._id, ...leaseAvailable(now) },
      {
        $set: {
          stateHash: hashSecret(state),
          browserHash: hashSecret(browser),
          stateExpiresAt: new Date(now.getTime() + 600_000),
          sessionVersion: user.sessionVersion ?? 0,
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
  } catch (error) {
    if (error.code === 11000)
      throw new AppError(409, 'Calendar synchronization is running. Try again shortly');
    throw error;
  }
  return {
    state,
    browser,
    url: oauth.generateAuthUrl({
      scope: [scope],
      access_type: 'offline',
      prompt: 'consent',
      state,
    }),
  };
}

export async function finishCalendarAuthorization({ state, code, error }, browser) {
  const oauth = oauthClient();
  if (!browser)
    throw new AppError(400, 'Calendar authorization expired. Connect again from My schedule');
  const connection = await CalendarConnection.findOneAndUpdate(
    {
      stateHash: hashSecret(state),
      browserHash: hashSecret(browser),
      stateExpiresAt: { $gt: new Date() },
    },
    { $unset: { stateHash: 1, browserHash: 1, stateExpiresAt: 1 } },
    { returnDocument: 'after' },
  ).select('+encryptedTokens');
  if (!connection)
    throw new AppError(400, 'Calendar authorization expired or was already used. Connect again');
  const student = await User.findById(connection.student);
  if (
    !student?.isActive ||
    student.role !== 'STUDENT' ||
    (student.sessionVersion ?? 0) !== connection.sessionVersion
  ) {
    throw new AppError(401, 'Your session ended. Log in and connect your calendar again');
  }
  if (error) return false;
  const { tokens } = await oauth.getToken(code);
  if (!tokens.refresh_token)
    throw new AppError(
      409,
      'Google did not grant offline access. Remove Advisa access in Google and connect again',
    );
  // A newer connect/disconnect request must not be overwritten by this older callback.
  const saved = await CalendarConnection.updateOne(
    { _id: connection._id, updatedAt: connection.updatedAt, stateHash: { $exists: false } },
    {
      $set: {
        encryptedTokens: encryptTokens(tokens, env.CALENDAR_ENCRYPTION_KEY),
        connectedAt: new Date(),
      },
    },
  );
  if (!saved.modifiedCount) throw new AppError(409, 'This connection changed. Connect again');
  return true;
}

async function claimConnection(studentId) {
  const now = new Date();
  const connection = await CalendarConnection.findOneAndUpdate(
    { student: studentId, connectedAt: { $exists: true }, ...leaseAvailable(now) },
    { $set: { leaseId: randomUUID(), leaseUntil: new Date(now.getTime() + 120_000) } },
    { returnDocument: 'after' },
  ).select('+encryptedTokens');
  if (!connection)
    throw new AppError(
      409,
      'Connect Google Calendar first, or wait for the current operation to finish',
    );
  return connection;
}

async function authorizedClient(connection) {
  const oauth = oauthClient();
  let tokens;
  try {
    tokens = decryptTokens(connection.encryptedTokens, env.CALENDAR_ENCRYPTION_KEY);
  } catch {
    throw new AppError(409, 'Calendar credentials cannot be read. Disconnect and connect again');
  }
  oauth.setCredentials(tokens);
  // Persist refreshed tokens before use; preserve the refresh token when Google omits it.
  const { credentials } = await oauth.refreshAccessToken();
  const updatedTokens = {
    ...tokens,
    ...credentials,
    refresh_token: credentials.refresh_token ?? tokens.refresh_token,
  };
  oauth.setCredentials(updatedTokens);
  const saved = await CalendarConnection.updateOne(activeLease(connection), {
    $set: { encryptedTokens: encryptTokens(updatedTokens, env.CALENDAR_ENCRYPTION_KEY) },
  });
  if (!saved.matchedCount) throw changedConnection();
  return oauth;
}

function calendarFailure(error) {
  if (error instanceof AppError) return error;
  const reasons = error.response?.data?.error?.errors ?? [];
  if (
    reasons.some(({ reason }) =>
      ['rateLimitExceeded', 'userRateLimitExceeded', 'quotaExceeded'].includes(reason),
    )
  ) {
    return new AppError(502, 'Google Calendar is temporarily limiting requests. Try again later');
  }
  if (
    [400, 401, 403].includes(Number(error.code)) ||
    error.response?.data?.error === 'invalid_grant'
  ) {
    return new AppError(
      409,
      'Google Calendar access expired or was denied. Disconnect and connect again',
    );
  }
  return new AppError(502, 'Google Calendar could not complete the request. Try again shortly');
}

// REQ-116: student-owned, processed current schedule only. No client-supplied event contents.
export async function syncCalendar(
  user,
  {
    authorize = authorizedClient,
    createCalendar = (auth) => google.calendar({ version: 'v3', auth, timeout: 15_000 }),
  } = {},
) {
  const { term, schedule } = await getCurrentSchedule(user._id, user);
  if (!schedule?.processedAt)
    throw new AppError(409, 'Your schedule must be processed before synchronization');
  const connection = await claimConnection(user._id);
  const guard = { _id: connection._id, leaseId: connection.leaseId };
  const save = async (update) => {
    const result = await CalendarConnection.updateOne(activeLease(connection), update);
    if (!result.matchedCount) throw changedConnection();
  };
  const renew = async () => {
    await save({ $set: { leaseUntil: new Date(Date.now() + 120_000) } });
  };
  try {
    const auth = await authorize(connection);
    // Authorization can wait on Google long enough for another worker to take over.
    await renew();
    const calendar = createCalendar(auth);
    if (connection.calendarId) {
      try {
        await calendar.calendars.get({ calendarId: connection.calendarId });
      } catch (error) {
        // 403 also represents rate limits: never replace a calendar merely for denied access.
        if (![404, 410].includes(Number(error.code))) throw error;
        await renew();
        await save({ $unset: { calendarId: 1 } });
        connection.calendarId = undefined;
      }
    }
    if (!connection.calendarId) {
      await renew();
      const { data } = await calendar.calendars.insert({
        requestBody: { summary: 'Advisa', timeZone: 'Africa/Cairo' },
      });
      await save({ $set: { calendarId: data.id } });
      connection.calendarId = data.id;
    }
    await renew();
    const events = scheduleCalendarEvents(schedule, term);
    const count = await reconcileCalendarEvents(
      calendar,
      connection.calendarId,
      term._id,
      events,
      renew,
    );
    const [current, currentTerm] = await Promise.all([
      StudentSchedule.findById(schedule._id).select('version processedAt'),
      AcademicTerm.findOne({ isCurrent: true }).select('_id'),
    ]);
    if (
      !current?.processedAt ||
      current.version !== schedule.version ||
      String(currentTerm?._id) !== String(term._id)
    ) {
      throw new AppError(
        409,
        'Your schedule changed while synchronizing. Sync the latest processed schedule again',
      );
    }
    await save({
      $set: {
        lastSyncedAt: new Date(),
        syncedSchedule: schedule._id,
        syncedVersion: schedule.version,
      },
    });
    return { eventCount: count, version: schedule.version };
  } catch (error) {
    throw calendarFailure(error);
  } finally {
    await CalendarConnection.updateOne(guard, { $unset: { leaseId: 1, leaseUntil: 1 } });
  }
}

export async function disconnectCalendar(studentId) {
  const connection = await claimConnection(studentId);
  let revoked;
  try {
    try {
      const tokens = decryptTokens(connection.encryptedTokens, env.CALENDAR_ENCRYPTION_KEY);
      await oauthClient().revokeToken(tokens.refresh_token);
      revoked = true;
    } catch (error) {
      // Local disconnect must still work if Google is down or the encryption key was rotated.
      revoked = Number(error.code) === 400;
    }
    const disconnected = await CalendarConnection.updateOne(activeLease(connection), {
      $unset: {
        encryptedTokens: 1,
        connectedAt: 1,
        stateHash: 1,
        browserHash: 1,
        stateExpiresAt: 1,
        lastSyncedAt: 1,
        syncedSchedule: 1,
        syncedVersion: 1,
      },
    });
    if (!disconnected.matchedCount) throw changedConnection();
    return { revoked };
  } finally {
    await CalendarConnection.updateOne(
      { _id: connection._id, leaseId: connection.leaseId },
      { $unset: { leaseId: 1, leaseUntil: 1 } },
    );
  }
}
