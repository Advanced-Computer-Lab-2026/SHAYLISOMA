import { z } from 'zod';
import { User } from '../models/User.js';
import { NotificationDelivery } from '../models/NotificationDelivery.js';
import { AppError } from '../utils/AppError.js';
import { notificationEvents } from './notificationEvents.js';
import { objectId } from '../validators/common.validators.js';

const eventSchema = z
  .object({
    type: z.enum(Object.keys(notificationEvents)),
    studentId: objectId,
    resourceId: objectId,
    financialResource: z.enum(['payments', 'deferred-charges']).optional(),
    transitionId: z.string().min(1).max(200),
  })
  .strict();

// REQ-5 / REQ-117: the student page each event leads to (all of them exist for that student type)
const STUDENT_LINKS = Object.freeze({
  SWAP_OPENED: '/swaps',
  SWAP_COMPLETED: '/swaps',
  DOUBLE_SWITCH_AVAILABLE: (id) => `/swaps?switch=double&proposal=${id}`,
  DOUBLE_SWITCH_COMPLETED: '/my-schedule',
  DOUBLE_SWITCH_CANCELLED: '/swaps?switch=double',
  DOUBLE_SWITCH_EXPIRED: '/swaps?switch=double',
  SCHEDULE_REVIEW_READY: '/my-schedule',
  SCHEDULE_PROCESSED: '/my-schedule',
  SCHEDULE_REOPENED: '/my-schedule',
  SLOT_CHANGE_APPROVED: '/slot-change-requests',
  SLOT_CHANGE_REJECTED: '/slot-change-requests',
  EXTRA_HOURS_APPROVED: (id) => `/approved-extra-hours/${id}`,
  EXTRA_HOURS_REJECTED: (id) => `/extra-hours-history/${id}`,
  PAYMENT_COMPLETED: '/my-financial-history',
  PAYMENT_FAILED: '/approved-extra-hours',
  DEFERRED_CHARGE_CREATED: '/my-financial-history',
  DEFERRED_CHARGE_SETTLED: '/my-financial-history',
  REFUND_COMPLETED: '/wallet',
  DEFERRED_CHARGE_CANCELLED: '/my-financial-history',
  GRADUATION_PLAN_ACCEPTED: (id) => `/my-graduation-plans/${id}`,
  GRADUATION_PLAN_REJECTED: null,
  EXIT_EXAM_APPROVED: '/my-exit-exams',
  EXIT_EXAM_REJECTED: '/my-exit-exams',
});

export async function queueDelivery(input, session = null) {
  // Index uniqueness is the final race guard; same-key upserts serialize in transactions.
  await NotificationDelivery.updateOne(
    { eventKey: input.eventKey, recipient: input.recipient, channel: input.channel },
    { $setOnInsert: input },
    { upsert: true, session },
  );
}

// REQ-117/119/120: callers identify a committed domain transition, not arbitrary recipients/text.
export async function publishNotificationEvent(input, { session = null } = {}) {
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, 'Invalid internal notification event');
  const event = parsed.data;
  const definition = notificationEvents[event.type];
  const student = await User.findOne({ _id: event.studentId, role: 'STUDENT' }).session(session);
  if (!student?.isActive) return 0;
  const type = student.studentProfile.studentType;
  if (
    definition.audience !== 'STUDENT' &&
    !['ADVISOR', 'COORDINATOR', type].includes(definition.audience)
  )
    return 0;
  if (['ADVISOR', 'COORDINATOR'].includes(definition.audience) && type !== 'ADVISING') return 0;
  let recipients;
  if (definition.audience === 'ADVISOR') {
    recipients = await User.find({
      _id: student.studentProfile.assignedAdvisor,
      role: 'ADVISOR',
      isActive: true,
      'advisorProfile.isInAdvisingSystem': true,
    }).session(session);
  } else if (definition.audience === 'COORDINATOR') {
    recipients = await User.find({ role: 'COORDINATOR', isActive: true }).session(session);
  } else recipients = [student];
  for (const recipient of recipients) {
    // REQ-5: a student's notification opens the page where they act on it, never
    // /notifications itself (that was a button leading back to the same page)
    const studentLink = STUDENT_LINKS[event.type];
    const coordinatorLink = {
      EXTRA_HOURS_SUBMITTED: `/extra-hours-review/${event.resourceId}`,
      MANDATORY_REMOVAL_SUBMITTED: '/mandatory-course-removal-requests',
      FINANCIAL_REVERSAL_SUBMITTED:
        event.financialResource &&
        `/extra-hours-financial-records/${event.financialResource}/${event.resourceId}`,
    }[event.type];
    const link =
      recipient.role === 'STUDENT'
        ? typeof studentLink === 'function'
          ? studentLink(event.resourceId)
          : (studentLink ?? null)
        : recipient.role === 'ADVISOR'
          ? `/advising-students/${student._id}`
          : (coordinatorLink ?? `/students/${student._id}`);
    await queueDelivery(
      {
        eventKey: `${event.type}:${event.resourceId}:${event.transitionId}`,
        recipient: recipient._id,
        channel: 'IN_APP',
        eventType: event.type,
        payload: {
          title: definition.title,
          message:
            definition.message ??
            (event.type === 'GRADUATION_PLAN_REJECTED'
              ? 'The Coordinator returned your plan to your Advisor for revision.'
              : `${definition.title} for ${student.fullName} (${student.studentProfile.studentId}).`),
          link,
          studentId: String(student._id),
          ...(recipient.role === 'ADVISOR' && { expectedAdvisorId: String(recipient._id) }),
        },
      },
      session,
    );
  }
  return recipients.length;
}
