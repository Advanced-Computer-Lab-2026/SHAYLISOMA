// REQ-87: shared UI state/validation; the existing server remains authoritative.
export function canRecordDecision(request) {
  return (
    request?.decision === 'PENDING' &&
    (request.settlementOption === null || request.settlementOption === undefined) &&
    request.settlementStatus === 'NOT_APPLICABLE'
  );
}

export function decisionNoteError(note) {
  return !note.trim() || note.trim().length > 2000
    ? 'Enter a response note between 1 and 2,000 characters'
    : '';
}
