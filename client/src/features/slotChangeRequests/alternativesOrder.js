// REQ-47: place slots without timetable conflicts first, then conflicting slots at the end of the pages.
export function sortAlternatives(alternatives = []) {
  return [...alternatives].sort((a, b) => {
    const aConflict = a?.isTimetableValid ? 0 : 1;
    const bConflict = b?.isTimetableValid ? 0 : 1;
    if (aConflict !== bConflict) return aConflict - bConflict;
    return (a?.groupNumber ?? 0) - (b?.groupNumber ?? 0);
  });
}
