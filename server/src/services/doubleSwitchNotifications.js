import { DOUBLE_SWITCH_STATUS as STATUS } from '../models/DoubleSwitchProposal.js';
import { publishNotificationEvent } from './notificationPublisher.service.js';

const eventTypes = {
  [STATUS.PENDING]: 'DOUBLE_SWITCH_AVAILABLE',
  [STATUS.COMPLETED]: 'DOUBLE_SWITCH_COMPLETED',
  [STATUS.DECLINED]: 'DOUBLE_SWITCH_CANCELLED',
  [STATUS.CANCELLED]: 'DOUBLE_SWITCH_CANCELLED',
  [STATUS.EXPIRED]: 'DOUBLE_SWITCH_EXPIRED',
};

export async function queueDoubleSwitchNotifications(proposal, session) {
  for (const { student } of proposal.participants) {
    await publishNotificationEvent(
      {
        type: eventTypes[proposal.status],
        studentId: String(student),
        resourceId: String(proposal._id),
        transitionId: proposal.status,
      },
      { session },
    );
  }
}
