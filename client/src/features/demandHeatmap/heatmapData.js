import { DAYS } from '../../constants/enums.js';
import { labelFor } from '../../constants/labels.js';

export const EMPTY_FILTERS = Object.freeze({ semester: '', faculty: '', course: '', time: '' });
export const DAY_ORDER = Object.values(DAYS);
export const HEAT_LEVELS = {
  low: { label: 'Low · below 50%', tone: 'blue' },
  medium: { label: 'Medium · 50% to below 85%', tone: 'orange' },
  high: { label: 'High · 85% and above', tone: 'red' },
  unavailable: { label: 'Unavailable', tone: 'gray' },
};

export function occupancyLevel(value) {
  if (!Number.isFinite(value)) return 'unavailable';
  if (value < 50) return 'low';
  if (value < 85) return 'medium';
  return 'high';
}

const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 });
export const formatOccupancy = (value) =>
  Number.isFinite(value) ? percent.format(value / 100) : 'N/A';
export const timeKey = ({ day, startTime, endTime }) => `${day}|${startTime}|${endTime}`;
export const termLabel = (term) =>
  term ? `${labelFor(term.season)} ${term.academicYear}` : 'Term unavailable';
export const meetingLabel = ({ day, startTime, endTime }) =>
  `${labelFor(day)} ${startTime}–${endTime}`;
const rangeOf = ({ startTime, endTime }) => `${startTime}–${endTime}`;

export function buildHeatmapOfferings(occupancy, metadata, demand) {
  const offeringMetadata = new Map(metadata.offerings.map((row) => [row.offeringId, row]));
  const groupMetadata = new Map(metadata.groups.map((row) => [row.groupId, row]));
  return occupancy.map((offering) => {
    const details = offeringMetadata.get(offering._id);
    return {
      ...offering,
      faculty: details?.faculty ?? null,
      semesters: details?.semesters ?? [],
      recordedDemand: demand.get(offering._id),
      groups: offering.groups.map((group) => {
        const groupDetails = groupMetadata.get(group._id);
        return {
          ...group,
          meetings: groupDetails?.offeringId === offering._id ? groupDetails.meetings : [],
        };
      }),
    };
  });
}

const compareText = (a, b) => a.label.localeCompare(b.label, undefined, { numeric: true });

export function buildFilterOptions(offerings) {
  const semester = new Set();
  const faculty = new Set();
  const course = new Map();
  const time = new Map();
  for (const offering of offerings) {
    for (const value of offering.semesters) semester.add(value);
    if (offering.faculty) faculty.add(offering.faculty);
    if (offering.course) {
      course.set(offering.course._id, `${offering.course.code} · ${offering.course.name}`);
    }
    for (const group of offering.groups) {
      for (const meeting of group.meetings) time.set(timeKey(meeting), meeting);
    }
  }
  return {
    semester: [...semester]
      .sort((a, b) => a - b)
      .map((n) => ({ value: String(n), label: `Semester ${n}` })),
    faculty: [...faculty].sort().map((value) => ({ value, label: value })),
    course: [...course].map(([value, label]) => ({ value, label })).sort(compareText),
    time: [...time]
      .map(([value, meeting]) => ({ value, label: meetingLabel(meeting), meeting }))
      .sort(
        (a, b) =>
          DAY_ORDER.indexOf(a.meeting.day) - DAY_ORDER.indexOf(b.meeting.day) ||
          rangeOf(a.meeting).localeCompare(rangeOf(b.meeting)),
      ),
  };
}

// EF-12 — a time filter selects matching offerings and narrows group/time results.
// Offering totals still use their original EF-09 basis.
export function filterHeatmapOfferings(offerings, filters) {
  return offerings.flatMap((offering) => {
    if (
      (filters.semester && !offering.semesters.includes(Number(filters.semester))) ||
      (filters.faculty && offering.faculty !== filters.faculty) ||
      (filters.course && offering.course?._id !== filters.course)
    )
      return [];
    if (!filters.time) return [offering];

    const groups = offering.groups.flatMap((group) => {
      const meetings = group.meetings.filter((meeting) => timeKey(meeting) === filters.time);
      return meetings.length ? [{ ...group, meetings }] : [];
    });
    return groups.length ? [{ ...offering, groups }] : [];
  });
}

// EF-11 — count a group once per term/day/time bucket, independent of room or duplicate meetings.
export function aggregateTimeSlots(offerings) {
  const terms = new Map();
  for (const offering of offerings) {
    if (!offering.term?._id) continue;
    const termId = offering.term._id;
    for (const group of offering.groups) {
      for (const meeting of group.meetings) {
        if (!DAY_ORDER.includes(meeting.day) || !meeting.startTime || !meeting.endTime) continue;
        if (!terms.has(termId)) terms.set(termId, { term: offering.term, buckets: new Map() });
        const { buckets } = terms.get(termId);
        const key = timeKey(meeting);
        if (!buckets.has(key)) {
          buckets.set(key, { day: meeting.day, range: rangeOf(meeting), groups: new Map() });
        }
        const members = buckets.get(key).groups;
        if (!members.has(group._id)) members.set(group._id, { offering, group, rooms: new Set() });
        if (meeting.room) members.get(group._id).rooms.add(meeting.room);
      }
    }
  }
  return [...terms.values()].map(({ term, buckets }) => {
    const cells = new Map();
    const ranges = new Set();
    for (const [key, bucket] of buckets) {
      const groups = [...bucket.groups.values()];
      const assignedCount = groups.reduce((sum, { group }) => sum + group.assignedCount, 0);
      const capacity = groups.reduce((sum, { group }) => sum + group.capacity, 0);
      const occupancyPercentage = capacity > 0 ? (assignedCount / capacity) * 100 : null;
      cells.set(key, {
        ...bucket,
        key,
        term,
        groups,
        assignedCount,
        capacity,
        occupancyPercentage,
      });
      ranges.add(bucket.range);
    }
    return { term, cells, ranges: [...ranges].sort() };
  });
}
