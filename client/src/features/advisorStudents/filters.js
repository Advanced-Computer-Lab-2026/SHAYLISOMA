// REQ-52 pending-request types. Keys match PENDING_REQUEST_TYPES on the server.
export const PENDING_REQUEST_OPTIONS = [
  { value: 'CHANGE_REQUEST', label: 'Change request' },
  { value: 'APPROVAL', label: 'Approval request' },
  { value: 'PAYMENT_CHOICE', label: 'Payment option' },
];

export const EMPTY_FILTERS = {
  search: '',
  advisor: '',
  major: '',
  advisingReason: '',
  scheduleStatus: '',
  pendingRequestType: '',
};
