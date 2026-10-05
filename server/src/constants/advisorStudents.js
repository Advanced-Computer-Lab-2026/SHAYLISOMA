// Owner: Person 9 (REQ-52). There is no separate request model yet, so a student's pending
// request is derived from workflowStatus. Each type maps to the statuses that mean "pending".
import { ADVISING_WORKFLOW_STATUSES as STATUS } from './enums.js';

export const PENDING_REQUEST_TYPES = Object.freeze({
  CHANGE_REQUEST: [STATUS.CHANGE_REQUEST_PENDING],
  APPROVAL: [STATUS.PENDING_APPROVAL],
  PAYMENT_CHOICE: [STATUS.AWAITING_PAYMENT_CHOICE],
});