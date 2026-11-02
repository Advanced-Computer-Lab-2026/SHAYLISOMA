import { env } from '../config/env.js';
import * as calendar from '../services/googleCalendar.service.js';

const cookieName = (state) => `advisa.calendar.${state.slice(0, 16)}`;
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  path: '/api/calendar-connections/google/callback',
  secure: env.isProduction,
};

export async function status(req, res) {
  res.set('Cache-Control', 'no-store');
  res.json({ data: await calendar.calendarStatus(req.user._id) });
}

export async function connect(req, res) {
  const { state, browser, url } = await calendar.beginCalendarAuthorization(req.user);
  res.cookie(cookieName(state), browser, { ...cookieOptions, maxAge: 600_000 });
  res.json({ data: { url } });
}

export async function callback(req, res) {
  const query = req.valid.query;
  const browser = req.cookies?.[cookieName(query.state)];
  res.clearCookie(cookieName(query.state), cookieOptions);
  const destination = new URL('/my-schedule', env.CLIENT_URL);
  try {
    const connected = await calendar.finishCalendarAuthorization(query, browser);
    destination.searchParams.set('calendar', connected ? 'connected' : 'cancelled');
  } catch {
    // OAuth transport errors can contain authorization codes or tokens: never log/echo them.
    destination.searchParams.set('calendar', 'error');
  }
  res.set('Cache-Control', 'no-store').set('Referrer-Policy', 'no-referrer');
  res.redirect(303, destination.toString());
}

export async function sync(req, res) {
  res.json({
    data: await calendar.syncCalendar(req.user),
    message: 'Processed schedule synchronized with Google Calendar',
  });
}

export async function disconnect(req, res) {
  const { revoked } = await calendar.disconnectCalendar(req.user._id);
  res.json({
    data: null,
    message: revoked
      ? 'Google Calendar disconnected. Existing calendar events are kept'
      : 'Disconnected locally. Remove Advisa access in your Google account to revoke permission. Existing events are kept',
  });
}
