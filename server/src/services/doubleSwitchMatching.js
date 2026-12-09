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

export function matchDoubleSwitchCandidates(candidates, inDirectMatch) {
  const available = candidates.filter((candidate) => !inDirectMatch.has(candidate));
  const groups = candidatesByGroup(available);
  const cycles = new Map();

  function atDestination(from, destination) {
    const group = groups.get(JSON.stringify([courseKey(from), destination])) ?? [];
    return group.filter((to) => wantsAssignment(from, to));
  }

  for (const first of available) {
    const firstId = String(first.participant.request);
    for (const secondGroup of first.destinations) {
      for (const second of atDestination(first, secondGroup)) {
        if (String(second.participant.request) <= firstId) continue;
        for (const thirdGroup of second.destinations) {
          for (const third of atDestination(second, thirdGroup)) {
            if (String(third.participant.request) <= firstId || !wantsAssignment(third, first))
              continue;
            const cycle = [first, second, third];
            if (!hasConsistentSeatCounts(cycle)) continue;
            const participants = cycle.map((candidate) => candidate.participant);
            const cycleKey = fingerprint(
              participants.map((member) => [
                String(member.request),
                member.scheduleVersion,
                String(member.original.template),
              ]),
            );
            cycles.set(cycleKey, { cycleKey, participants });
          }
        }
      }
    }
  }

  return [...cycles.values()].sort((a, b) => a.cycleKey.localeCompare(b.cycleKey));
}
