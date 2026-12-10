import { sameCourseCodeSet } from './eligibleSwapGroups.service.js';
import { normalizeCourseCode } from '../models/Course.js';
import {
  doubleSwitchCandidate,
  fingerprint,
  hasConsistentSeatCounts,
} from './doubleSwitchSchedules.js';

export function wantsAssignment(from, to) {
  return (
    String(from.participant.student) !== String(to.participant.student) &&
    from.template !== to.template &&
    from.destinations.has(to.template) &&
    sameCourseCodeSet(from.courseCodes, to.courseCodes) &&
    (from.slotIds.length !== to.slotIds.length ||
      from.slotIds.some((id, index) => id !== to.slotIds[index]))
  );
}

function courseKey(candidate) {
  return JSON.stringify([...new Set(candidate.courseCodes.map(normalizeCourseCode))].sort());
}

// An incoming direct offer can be accepted unilaterally in the existing UI. For matching
// priority, a suitable direct match means two open requests that satisfy each other's wishes.
export function directMatches(candidates) {
  const direct = new Set();
  const groups = candidatesByGroup(candidates);
  for (const candidate of candidates) {
    for (const destination of candidate.destinations) {
      const partners = groups.get(JSON.stringify([courseKey(candidate), destination])) ?? [];
      for (const partner of partners) {
        if (wantsAssignment(candidate, partner) && wantsAssignment(partner, candidate)) {
          direct.add(candidate);
          direct.add(partner);
        }
      }
    }
  }
  return direct;
}

function candidatesByGroup(candidates) {
  const groups = new Map();
  for (const candidate of candidates) {
    const key = JSON.stringify([courseKey(candidate), candidate.template]);
    const group = groups.get(key) ?? [];
    group.push(candidate);
    groups.set(key, group);
  }
  return groups;
}

export function findDoubleSwitchCycles(entries, term, now = new Date()) {
  const candidates = entries
    .map((entry) => doubleSwitchCandidate(entry, term, now))
    .filter(Boolean);
  return matchDoubleSwitchCandidates(candidates, directMatches(candidates));
}

function byRequestAge(a, b) {
  return (
    (a.requestedAt?.getTime() ?? 0) - (b.requestedAt?.getTime() ?? 0) ||
    String(a.participant.request).localeCompare(String(b.participant.request))
  );
}

function canonicalCycle(cycle) {
  // Keep the original cycle key even when FIFO order differs from request ID order.
  const ids = cycle.map(({ participant }) => String(participant.request));
  const start = ids.indexOf([...ids].sort()[0]);
  const participants = [...cycle.slice(start), ...cycle.slice(0, start)].map(
    (candidate) => candidate.participant,
  );
  const cycleKey = fingerprint(
    participants.map((member) => [
      String(member.request),
      member.scheduleVersion,
      String(member.original.template),
    ]),
  );
  return { cycleKey, participants };
}

export function matchDoubleSwitchCandidates(candidates, inDirectMatch, previousKeys = new Set()) {
  const available = candidates
    .filter((candidate) => !inDirectMatch.has(candidate))
    .sort(byRequestAge);
  const groups = candidatesByGroup(available);
  const reserved = new Set();
  const offers = [];

  function destinations(from) {
    const key = courseKey(from);
    const choices = [...from.destinations].map(
      (destination) => groups.get(JSON.stringify([key, destination])) ?? [],
    );
    return choices.length === 1 ? choices[0] : choices.flat().sort(byRequestAge);
  }

  function findOffer(first) {
    for (const second of destinations(first)) {
      if (
        byRequestAge(second, first) <= 0 ||
        reserved.has(String(second.participant.student)) ||
        !wantsAssignment(first, second)
      )
        continue;
      for (const third of destinations(second)) {
        if (
          byRequestAge(third, first) <= 0 ||
          reserved.has(String(third.participant.student)) ||
          !wantsAssignment(second, third) ||
          !wantsAssignment(third, first)
        )
          continue;
        const cycle = [first, second, third];
        if (!hasConsistentSeatCounts(cycle)) continue;
        const offer = canonicalCycle(cycle);
        if (!previousKeys.has(offer.cycleKey)) return offer;
      }
    }
    return null;
  }

  for (const first of available) {
    if (reserved.has(String(first.participant.student))) continue;
    const offer = findOffer(first);
    if (offer) {
      offers.push(offer);
      for (const { student } of offer.participants) reserved.add(String(student));
    }
  }
  return offers;
}
