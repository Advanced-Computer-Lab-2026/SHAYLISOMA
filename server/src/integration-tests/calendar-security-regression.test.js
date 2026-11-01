import assert from 'node:assert/strict';
import test from 'node:test';
import { google } from 'googleapis';

process.env.GOOGLE_CLIENT_ID = 'calendar-regression-client';
process.env.GOOGLE_CLIENT_SECRET = 'calendar-regression-secret';
process.env.GOOGLE_REDIRECT_URI = 'http://localhost:5173/api/calendar-connections/google/callback';
process.env.CALENDAR_ENCRYPTION_KEY = 'cd'.repeat(32);
const { startTestEnvironment, databaseOptions, models } =
  await import('./helpers/test-environment.js');
const { CalendarConnection, AcademicTerm, StudentSchedule } = models;
const {
  beginCalendarAuthorization,
  finishCalendarAuthorization,
  syncCalendar,
  disconnectCalendar,
} = await import('../services/googleCalendar.service.js');
const { encryptTokens, decryptTokens } = await import('../services/calendarCrypto.js');

// REQ-116: exercise actual lease/database operations while replacing every Google transport.
test(
  'REQ-116 calendar security, provider failures and concurrency regressions',
  databaseOptions,
  async (t) => {
    const fixture = await startTestEnvironment(t);
    const { normal, term } = fixture;
    assert.equal((await fixture.assign()).status, 200);
    const tokens = { access_token: 'test-access', refresh_token: 'test-refresh' };
    async function resetConnection(extra = {}) {
      await CalendarConnection.deleteMany({});
      return CalendarConnection.create({
        student: normal._id,
        connectedAt: new Date(),
        calendarId: 'existing-advisa-calendar',
        encryptedTokens: encryptTokens(tokens, process.env.CALENDAR_ENCRYPTION_KEY),
        ...extra,
      });
    }
    function provider() {
      const calls = [];
      const events = new Map();
      return {
        calls,
        calendars: {
          get: async () => {
            calls.push('calendar:get');
            return { data: {} };
          },
          insert: async () => {
            calls.push('calendar:insert');
            return { data: { id: 'new-calendar' } };
          },
        },
        events: {
          list: async () => {
            calls.push('events:list');
            return { data: { items: [] } };
          },
          insert: async ({ requestBody }) => {
            calls.push('events:insert');
            events.set(requestBody.id, requestBody);
          },
          update: async () => calls.push('events:update'),
          delete: async () => calls.push('events:delete'),
        },
      };
    }
    const options = (calendar, authorize = async () => ({})) => ({
      authorize,
      createCalendar: () => calendar,
    });

    await t.test(
      'status returns safe schedule identity even when versions match across schedules',
      async () => {
        const empty = await fixture.request('/calendar-connections/google', normal);
        assert.equal(empty.status, 200);
        assert.equal(empty.data.syncedSchedule, null);
        const stored = await fixture.storedSchedule();
        await resetConnection({ syncedSchedule: stored._id, syncedVersion: stored.version });
        const status = await fixture.request('/calendar-connections/google', normal);
        assert.equal(status.status, 200);
        assert.equal(status.data.syncedSchedule, String(stored._id));
        assert.equal(status.data.syncedVersion, stored.version);
        assert.deepEqual(Object.keys(status.data).sort(), [
          'configured',
          'connected',
          'lastSyncedAt',
          'syncedSchedule',
          'syncedVersion',
        ]);
        assert.equal(JSON.stringify(status.data).includes(tokens.refresh_token), false);
        assert.equal(JSON.stringify(status.data).includes(tokens.access_token), false);
      },
    );

    await t.test('a denied calendar cannot silently create a duplicate calendar', async () => {
      await resetConnection();
      const calendar = provider();
      calendar.calendars.get = async () => {
        throw Object.assign(new Error('denied'), { code: 403 });
      };
      await assert.rejects(syncCalendar(normal, options(calendar)), { status: 409 });
      assert.deepEqual(calendar.calls, []);
      const connection = await CalendarConnection.findOne({ student: normal._id });
      assert.equal(connection.calendarId, 'existing-advisa-calendar');
      assert.equal(connection.leaseId, undefined);
    });

    await t.test(
      'Google quota limits preserve the calendar and ask for retry rather than reconnection',
      async () => {
        await resetConnection();
        const calendar = provider();
        calendar.calendars.get = async () => {
          throw Object.assign(new Error('quota'), {
            code: 403,
            response: {
              data: { error: { errors: [{ reason: 'userRateLimitExceeded' }] } },
            },
          });
        };
        await assert.rejects(
          syncCalendar(normal, options(calendar)),
          (error) => error.status === 502 && /Try again later/.test(error.message),
        );
        assert.deepEqual(calendar.calls, []);
        assert.equal(
          (await CalendarConnection.findOne({ student: normal._id })).calendarId,
          'existing-advisa-calendar',
        );
      },
    );

    for (const lostOwnership of ['replaced', 'expired']) {
      await t.test(
        `authorization cannot continue after its lease is ${lostOwnership}`,
        async () => {
          await resetConnection({ calendarId: undefined });
          const calendar = provider();
          const authorize = async (connection) => {
            await CalendarConnection.updateOne(
              { _id: connection._id },
              {
                $set:
                  lostOwnership === 'replaced'
                    ? { leaseId: 'replacement-worker', leaseUntil: new Date(Date.now() + 120_000) }
                    : { leaseUntil: new Date(0) },
              },
            );
            return {};
          };
          await assert.rejects(syncCalendar(normal, options(calendar, authorize)), { status: 409 });
          assert.deepEqual(calendar.calls, []);
          const connection = await CalendarConnection.findOne({ student: normal._id });
          assert.equal(connection.lastSyncedAt, undefined);
          if (lostOwnership === 'replaced') assert.equal(connection.leaseId, 'replacement-worker');
        },
      );
    }

    await t.test(
      'a missing calendar cannot be recreated after the lease changes during lookup',
      async () => {
        await resetConnection();
        const calendar = provider();
        calendar.calendars.get = async () => {
          await CalendarConnection.updateOne(
            { student: normal._id },
            {
              $set: { leaseId: 'new-worker', leaseUntil: new Date(Date.now() + 120_000) },
            },
          );
          throw Object.assign(new Error('gone'), { code: 404 });
        };
        await assert.rejects(syncCalendar(normal, options(calendar)), { status: 409 });
        assert.deepEqual(calendar.calls, []);
        assert.equal(
          (await CalendarConnection.findOne({ student: normal._id })).calendarId,
          'existing-advisa-calendar',
        );
      },
    );

    await t.test(
      'an expired lease is safely reclaimed and only the new owner is released',
      async () => {
        await resetConnection({ leaseId: 'dead-worker', leaseUntil: new Date(0) });
        const calendar = provider();
        assert.equal((await syncCalendar(normal, options(calendar))).eventCount, 5);
        const connection = await CalendarConnection.findOne({ student: normal._id });
        assert.equal(connection.leaseId, undefined);
        assert.equal(connection.syncedVersion, 1);
      },
    );

    await t.test(
      'a deleted calendar is replaced once and persisted for the next synchronization',
      async () => {
        await resetConnection();
        const calendar = provider();
        calendar.calendars.get = async () => {
          throw Object.assign(new Error('gone'), { code: 404 });
        };
        await syncCalendar(normal, options(calendar));
        assert.equal(calendar.calls.filter((call) => call === 'calendar:insert').length, 1);
        assert.equal(
          (await CalendarConnection.findOne({ student: normal._id })).calendarId,
          'new-calendar',
        );
      },
    );

    await t.test(
      'a superseded OAuth callback cannot overwrite a newer connection request',
      async (st) => {
        await resetConnection();
        const authorization = await beginCalendarAuthorization(normal);
        let newer;
        st.mock.method(google.auth.OAuth2.prototype, 'getToken', async () => {
          newer = await beginCalendarAuthorization(normal);
          return { tokens: { refresh_token: 'superseded-refresh' } };
        });
        await assert.rejects(
          finishCalendarAuthorization(
            { state: authorization.state, code: 'test-code' },
            authorization.browser,
          ),
          { status: 409 },
        );
        const connection = await CalendarConnection.findOne({ student: normal._id }).select(
          '+encryptedTokens',
        );
        assert.equal(
          decryptTokens(connection.encryptedTokens, process.env.CALENDAR_ENCRYPTION_KEY)
            .refresh_token,
          tokens.refresh_token,
        );
        assert.notEqual(newer.state, authorization.state);
      },
    );

    await t.test(
      'refresh token rotation persists without dropping a previously issued refresh token',
      async (st) => {
        await resetConnection();
        const calendar = provider();
        st.mock.method(google.auth.OAuth2.prototype, 'refreshAccessToken', async () => ({
          credentials: { access_token: 'rotated-access' },
        }));
        await syncCalendar(normal, { createCalendar: () => calendar });
        const connection = await CalendarConnection.findOne({ student: normal._id }).select(
          '+encryptedTokens',
        );
        const saved = decryptTokens(
          connection.encryptedTokens,
          process.env.CALENDAR_ENCRYPTION_KEY,
        );
        assert.equal(saved.access_token, 'rotated-access');
        assert.equal(saved.refresh_token, tokens.refresh_token);
      },
    );

    await t.test(
      'a late token refresh cannot overwrite the replacement workers credentials',
      async (st) => {
        await resetConnection();
        const calendar = provider();
        st.mock.method(google.auth.OAuth2.prototype, 'refreshAccessToken', async () => {
          await CalendarConnection.updateOne(
            { student: normal._id },
            {
              $set: {
                leaseId: 'replacement-worker',
                leaseUntil: new Date(Date.now() + 120_000),
              },
            },
          );
          return { credentials: { access_token: 'stale-access' } };
        });
        await assert.rejects(syncCalendar(normal, { createCalendar: () => calendar }), {
          status: 409,
        });
        const connection = await CalendarConnection.findOne({ student: normal._id }).select(
          '+encryptedTokens',
        );
        assert.equal(
          decryptTokens(connection.encryptedTokens, process.env.CALENDAR_ENCRYPTION_KEY)
            .access_token,
          tokens.access_token,
        );
        assert.equal(connection.leaseId, 'replacement-worker');
        assert.deepEqual(calendar.calls, []);
      },
    );

    await t.test(
      'a lost lease during final persistence cannot return successful synchronization',
      async (st) => {
        await resetConnection();
        const calendar = provider();
        const updateOne = CalendarConnection.updateOne.bind(CalendarConnection);
        st.mock.method(CalendarConnection, 'updateOne', (filter, update, ...args) => {
          if (!update.$set?.lastSyncedAt) return updateOne(filter, update, ...args);
          return (async () => {
            await updateOne(
              { student: normal._id },
              {
                $set: {
                  leaseId: 'replacement-worker',
                  leaseUntil: new Date(Date.now() + 120_000),
                },
              },
            );
            return updateOne(filter, update, ...args);
          })();
        });
        await assert.rejects(syncCalendar(normal, options(calendar)), { status: 409 });
        const connection = await CalendarConnection.findOne({ student: normal._id });
        assert.equal(connection.lastSyncedAt, undefined);
        assert.equal(connection.leaseId, 'replacement-worker');
      },
    );

    await t.test(
      'a stale disconnect cannot report removal of a newer connections credentials',
      async (st) => {
        await resetConnection();
        st.mock.method(google.auth.OAuth2.prototype, 'revokeToken', async () => {
          await CalendarConnection.updateOne(
            { student: normal._id },
            {
              $set: {
                leaseId: 'replacement-worker',
                leaseUntil: new Date(Date.now() + 120_000),
              },
            },
          );
        });
        await assert.rejects(disconnectCalendar(normal._id), { status: 409 });
        const connection = await CalendarConnection.findOne({ student: normal._id }).select(
          '+encryptedTokens',
        );
        assert.ok(connection.connectedAt);
        assert.ok(connection.encryptedTokens);
        assert.equal(connection.leaseId, 'replacement-worker');
      },
    );

    await t.test(
      'revoked authorization returns a reconnect error and releases its lease',
      async (st) => {
        await resetConnection();
        st.mock.method(google.auth.OAuth2.prototype, 'refreshAccessToken', async () => {
          throw Object.assign(new Error('provider secret must never escape'), {
            response: { data: { error: 'invalid_grant' } },
          });
        });
        await assert.rejects(
          syncCalendar(normal, { createCalendar: () => assert.fail('must not call calendar') }),
          (error) =>
            error.status === 409 &&
            /connect again/.test(error.message) &&
            !error.message.includes('secret'),
        );
        assert.equal(
          (await CalendarConnection.findOne({ student: normal._id })).leaseId,
          undefined,
        );
      },
    );

    await t.test('term changes during sync prevent recording stale success', async () => {
      await resetConnection();
      const calendar = provider();
      calendar.events.list = async () => {
        await AcademicTerm.updateOne({ _id: term._id }, { $set: { isCurrent: false } });
        return { data: { items: [] } };
      };
      try {
        await assert.rejects(syncCalendar(normal, options(calendar)), { status: 409 });
        assert.equal(
          (await CalendarConnection.findOne({ student: normal._id })).lastSyncedAt,
          undefined,
        );
      } finally {
        await AcademicTerm.updateOne({ _id: term._id }, { $set: { isCurrent: true } });
      }
    });

    await t.test('reopened schedules cannot be recorded as successfully synchronized', async () => {
      await resetConnection();
      const stored = await fixture.storedSchedule();
      const calendar = provider();
      calendar.events.list = async () => {
        await StudentSchedule.updateOne({ _id: stored._id }, { $set: { processedAt: null } });
        return { data: { items: [] } };
      };
      try {
        await assert.rejects(syncCalendar(normal, options(calendar)), { status: 409 });
        assert.equal(
          (await CalendarConnection.findOne({ student: normal._id })).lastSyncedAt,
          undefined,
        );
      } finally {
        await StudentSchedule.updateOne(
          { _id: stored._id },
          { $set: { processedAt: stored.processedAt } },
        );
      }
    });
  },
);
