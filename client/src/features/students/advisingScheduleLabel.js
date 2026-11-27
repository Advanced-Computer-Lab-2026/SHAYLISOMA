import { ADVISING_WORKFLOW_STATUSES } from '../../constants/enums';

// REQ-62 / REQ-74
export function advisingScheduleLabel(workflowStatus) {
  const { NOT_STARTED, DRAFT, REOPENED } = ADVISING_WORKFLOW_STATUSES;
  if (workflowStatus === NOT_STARTED) return 'Build schedule';
  if (workflowStatus === DRAFT || workflowStatus === REOPENED) return 'Continue schedule';
  return 'Open schedule';
}
