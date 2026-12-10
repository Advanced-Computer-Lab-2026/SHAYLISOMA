import { useEffect, useState } from 'react';
import { offeringsApi } from '../api';

export const SESSION_TYPES = [
  ['LECTURE', 'Lecture', 'lectureHours'],
  ['TUTORIAL', 'Tutorial', 'tutorialHours'],
  ['LAB', 'Lab', 'labHours'],
];

// REQ-27: the server refuses to publish an offering until it has a group for every kind of
// session its course teaches. The same rule, read from the course's hours.
export function neededTypes(course) {
  if (!course) return [];
  return SESSION_TYPES.filter(([, , field]) => Number(course[field]) > 0).map(([type]) => type);
}

export function missingTypes(course, slots = []) {
  return neededTypes(course).filter((type) => !slots.some((slot) => slot.type === type));
}

export function missingTimeline(assessments = []) {
  return ['MIDTERM', 'FINAL'].filter(
    (type) => !assessments.some((assessment) => assessment.type === type),
  );
}

/** 'Needs a lab group' / 'Needs a tutorial and a lab group' */
export function needsText(missing) {
  if (!missing.length) return '';
  const names = missing.map((type) =>
    SESSION_TYPES.find(([value]) => value === type)[1].toLowerCase(),
  );
  return `Needs ${names.join(', ')}`;
}

/** Seats a student takes one of: the lecture groups when there are any, otherwise the first type. */
export function seatsOf(slots = []) {
  const type = SESSION_TYPES.map(([value]) => value).find((value) =>
    slots.some((slot) => slot.type === value),
  );
  const ofType = slots.filter((slot) => slot.type === type);
  return {
    capacity: ofType.reduce((sum, slot) => sum + (slot.capacity ?? 0), 0),
    taken: ofType.reduce((sum, slot) => sum + (slot.assignedCount ?? 0), 0),
  };
}

/** The offering's state for the lists: published, ready to publish, or missing a group. */
export function readinessOf(offering, course, slots) {
  if (offering.isPublished) return 'PUBLISHED';
  if (!slots || !course) return 'UNKNOWN';
  return missingTypes(course, slots).length || missingTimeline(offering.assessments).length
    ? 'MISSING'
    : 'READY';
}

/**
 * The groups (slots) of each offering, by offering id. The offerings list has no slots, so each
 * offering's details are read, a few at a time. `version` re-reads them (after a change).
 */
export function useOfferingSlots(ids, version = 0) {
  const key = ids.join(',');
  const [state, setState] = useState({ key: '', version: -1, slots: {} });
  const loaded = state.key === key && state.version === version;

  useEffect(() => {
    let active = true;
    const list = key ? key.split(',') : [];
    const found = {};
    let next = 0;
    async function worker() {
      while (active && next < list.length) {
        const id = list[next++];
        try {
          found[id] = (await offeringsApi.getById(id)).data?.slots ?? [];
        } catch {
          found[id] = null;
        }
      }
    }
    Promise.all(Array.from({ length: Math.min(6, list.length) }, worker)).then(() => {
      if (active) setState({ key, version, slots: found });
    });
    return () => {
      active = false;
    };
  }, [key, version]);

  // The last answer stays on screen while a newer one loads
  return { slotsById: state.slots, loading: !loaded };
}

export function timelineNeedsText(assessments = []) {
  const missing = missingTimeline(assessments);
  if (!missing.length) return '';
  return `Add ${missing.map((type) => `a ${type.toLowerCase()}`).join(' and ')}`;
}
