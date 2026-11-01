import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { hashSecret } from './calendarCrypto.js';

dayjs.extend(utc);
dayjs.extend(timezone);
const zone = 'Africa/Cairo';
const weekdays = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const recurrenceDays = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

// REQ-116: use wall-clock dates in Cairo, rebuilding each timestamp to respect DST changes.
export function scheduleCalendarEvents(schedule, term) {
  const firstDate = dayjs(term.teachingStartDate).tz(zone).format('YYYY-MM-DD');
  const lastDate = dayjs(term.teachingEndDate).tz(zone).format('YYYY-MM-DD');
  const until = dayjs.tz(`${lastDate} 23:59:59`, zone).utc().format('YYYYMMDDTHHmmss[Z]');
  const events = [];
  for (const item of schedule.items) {
    for (const slot of item.slots) {
      for (const [index, meeting] of slot.meetings.entries()) {
        let date = dayjs.utc(firstDate);
        while (weekdays[date.day()] !== meeting.day) date = date.add(1, 'day');
        if (date.format('YYYY-MM-DD') > lastDate) continue;
        const dateString = date.format('YYYY-MM-DD');
        const instructors = slot.offering?.instructors ?? [];
        events.push({
          id: hashSecret(`${schedule._id}:${slot._id}:${index}`),
          summary: `${item.course.code} — ${item.course.name} (${slot.type.toLowerCase()})`,
          description: [
            `${item.course.code} · ${item.course.name}`,
            `${slot.type} · ${meeting.startTime}–${meeting.endTime} · Africa/Cairo`,
            ...(instructors.length ? [`Instructors: ${instructors.join(', ')}`] : []),
          ].join('\n'),
          location: meeting.room ?? '',
          start: {
            dateTime: dayjs.tz(`${dateString} ${meeting.startTime}`, zone).format(),
            timeZone: zone,
          },
          end: {
            dateTime: dayjs.tz(`${dateString} ${meeting.endTime}`, zone).format(),
            timeZone: zone,
          },
          recurrence: [`RRULE:FREQ=WEEKLY;BYDAY=${recurrenceDays[date.day()]};UNTIL=${until}`],
          extendedProperties: {
            private: { advisaTerm: String(term._id), advisaSchedule: String(schedule._id) },
          },
        });
      }
    }
  }
  return events;
}

// REQ-116: reconcile only app-managed events of this term; stable IDs make retries harmless.
export async function reconcileCalendarEvents(
  calendar,
  calendarId,
  termId,
  events,
  renew = async () => {},
) {
  const existing = [];
  let pageToken;
  do {
    await renew();
    const { data } = await calendar.events.list({
      calendarId,
      privateExtendedProperty: [`advisaTerm=${termId}`],
      maxResults: 2500,
      pageToken,
    });
    existing.push(...(data.items ?? []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  const existingIds = new Set(existing.map((event) => event.id));
  const expectedIds = new Set(events.map((event) => event.id));
  for (const event of events) {
    await renew();
    const { id, ...requestBody } = event;
    if (existingIds.has(id)) {
      await calendar.events.update({ calendarId, eventId: id, requestBody });
    } else {
      try {
        await calendar.events.insert({ calendarId, requestBody: event });
      } catch (error) {
        if (Number(error.code) !== 409) throw error;
        await calendar.events.update({ calendarId, eventId: id, requestBody });
      }
    }
  }
  // Do not delete old series until all desired series have been saved successfully.
  for (const event of existing) {
    if (!expectedIds.has(event.id)) {
      await renew();
      try {
        await calendar.events.delete({ calendarId, eventId: event.id });
      } catch (error) {
        // Google returns 410 when an obsolete series was already removed by another client.
        if (Number(error.code) !== 410) throw error;
      }
    }
  }
  return events.length;
}
