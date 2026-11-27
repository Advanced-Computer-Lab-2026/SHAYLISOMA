import { labelFor } from '../../constants/labels';

/** "Tutorial 2" */
export const slotName = (slot) => (slot ? `${labelFor(slot.type)} ${slot.groupNumber}` : '—');

export function meetingLine(meeting) {
  return `${labelFor(meeting.day)} · ${meeting.startTime}–${meeting.endTime}${meeting.room ? ` · ${meeting.room}` : ''}`;
}
