import { User } from '../models/User.js';
import { queueDelivery } from './notificationPublisher.service.js';

// EF-48: internal coverage messages use the durable in-app outbox only.
export async function queueDelegatorNotice(
  { event, resource, title, message, advisors = [], coordinators = false, recipientNotice },
  session,
) {
  const recipients = await User.find({
    isActive: true,
    $or: [
      {
        _id: { $in: advisors.filter(Boolean) },
        role: 'ADVISOR',
        'advisorProfile.isInAdvisingSystem': true,
      },
      ...(coordinators ? [{ role: 'COORDINATOR' }] : []),
    ],
  })
    .select('role')
    .session(session)
    .lean();
  for (const recipient of recipients) {
    const coverage = event.startsWith('COVERAGE_') && event !== 'COVERAGE_NEEDED';
    const destination = recipient.role === 'COORDINATOR' ? '/advisor-workload' : '/delegated-work';
    const text =
      recipientNotice && String(recipient._id) === String(recipientNotice.id)
        ? recipientNotice
        : { title, message };
    await queueDelivery(
      {
        eventKey: 'DELEGATOR:' + event + ':' + resource,
        recipient: recipient._id,
        channel: 'IN_APP',
        eventType: 'DELEGATOR_' + event,
        payload: {
          title: text.title,
          message: text.message,
          expectedRole: recipient.role,
          link:
            event === 'COVERAGE_NEEDED'
              ? destination
              : destination +
                '?' +
                (coverage ? 'coverage' : 'delegation') +
                '=' +
                String(resource).split(':')[0],
        },
      },
      session,
    );
  }
}

const messages = {
  APPROVED: [
    'Temporary delegation approved',
    'Temporary responsibility has been transferred. Review the delegation for the receiving advisor and expiry.',
  ],
  OVERRIDDEN: [
    'Receiving advisor selected manually',
    'A Coordinator approved a different eligible receiving advisor.',
  ],
  REMINDER: [
    'Delegation expires soon',
    'Review the active delegation before temporary access ends.',
  ],
  EXPIRED: [
    'Delegation expired',
    'Temporary access ended. Any unfinished work returns to the original advisor.',
  ],
  COMPLETED: ['Delegated case completed', 'Open Advisa Delegator to review the recorded outcome.'],
  REVOKED: [
    'Delegation revoked',
    'Temporary access ended and unfinished work returns to the original advisor.',
  ],
};

export function queueDelegationNotice(event, grant, session) {
  const [title, message] = messages[event];
  return queueDelegatorNotice(
    {
      event,
      resource: grant._id,
      title,
      message,
      advisors: event === 'REMINDER' ? [grant.recipient] : [grant.originalAdvisor, grant.recipient],
      coordinators: event !== 'REMINDER',
      ...(event === 'APPROVED' &&
        grant.kind === 'GRADUATION_DRAFT' && {
          recipientNotice: {
            id: grant.recipient,
            title: 'Graduation plan delegated to you',
            message:
              'You have temporary responsibility for an authorized graduation plan. Open the case from your active delegated work to continue.',
          },
        }),
    },
    session,
  );
}
