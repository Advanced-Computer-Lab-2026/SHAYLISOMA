// REQ-40: the UI submits an assigned slot ID, never a proposed replacement or status.
export function requestFormErrors({ originalSlot, preferenceNote }, slots) {
  const errors = {};
  if (!originalSlot || !slots.some((slot) => slot._id === originalSlot))
    errors.originalSlot = 'Select a slot from your assigned schedule';
  if (preferenceNote.trim().length > 2000) errors.preferenceNote = 'Use 2,000 characters or fewer';
  return errors;
}
