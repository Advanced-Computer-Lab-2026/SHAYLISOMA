const days = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'];

// REQ-49: preserve every meeting and sort a copy for readable multi-page printing.
export function processedScheduleRows(schedule) {
  return schedule.items
    .flatMap((item) =>
      item.slots.flatMap((slot) =>
        slot.meetings.map((meeting) => ({
          code: item.course.code,
          name: item.course.name || 'Name unavailable',
          type: slot.type,
          groupNumber: slot.groupNumber,
          ...meeting,
          room: meeting.room || 'Not specified',
        })),
      ),
    )
    .sort(
      (a, b) =>
        days.indexOf(a.day) - days.indexOf(b.day) ||
        a.startTime.localeCompare(b.startTime) ||
        a.code.localeCompare(b.code),
    );
}
