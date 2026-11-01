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
    transitionId: z.string().min(1).max(200),
  })
  .strict();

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
    const link =
      recipient.role === 'STUDENT'
        ? event.type === 'SCHEDULE_PROCESSED'
          ? '/my-schedule'
          : '/notifications'
        : recipient.role === 'ADVISOR'
          ? `/advising-students/${student._id}`
          : `/students/${student._id}`;
    await queueDelivery(
      {
        eventKey: `${event.type}:${event.resourceId}:${event.transitionId}`,
        recipient: recipient._id,
        channel: 'IN_APP',
        eventType: event.type,
        payload: {
          title: definition.title,
          message: `${definition.title} for ${student.fullName} (${student.studentProfile.studentId}).`,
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
