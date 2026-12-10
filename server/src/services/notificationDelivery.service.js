import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import { randomUUID } from 'node:crypto';
import { NotificationDelivery } from '../models/NotificationDelivery.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { sendEmail } from '../utils/email.js';
import { resolveAlert } from './advisingAlerts.service.js';
import { notificationEvents } from './notificationEvents.js';

async function resolvePayload(delivery, recipient, now) {
  if (!recipient?.isActive) return null;
  if (['PROBATION_WARNING', 'ADVISING_DEADLINE'].includes(delivery.eventType))
    return resolveAlert(delivery, recipient, now);
  if (delivery.eventType.startsWith('DELEGATOR_')) {
    if (delivery.channel !== 'IN_APP' || recipient.role !== delivery.payload.expectedRole)
      return null;
    if (recipient.role === 'ADVISOR' && !recipient.advisorProfile?.isInAdvisingSystem) return null;
    if (delivery.eventType === 'DELEGATOR_REMINDER') {
      const grantId = delivery.eventKey.split(':')[2];
      if (
        !(await AdvisorCaseDelegation.exists({
          _id: grantId,
          recipient: recipient._id,
          status: 'ACTIVE',
          expiresAt: { $gt: now },
        }))
      )
        return null;
    }
    return delivery.payload;
  }
  const { studentId, expectedAdvisorId } = delivery.payload;
  const student = await User.findOne({ _id: studentId, role: 'STUDENT', isActive: true });
  if (!student) return null;
  const audience = notificationEvents[delivery.eventType]?.audience;
  if (!audience) return null;
  // Queued work can outlive role or student-type changes; recheck the same audience as publishing.
  const isStaffAudience = ['ADVISOR', 'COORDINATOR'].includes(audience);
  if (isStaffAudience && student.studentProfile.studentType !== 'ADVISING') return null;
  if (!isStaffAudience && recipient.role !== 'STUDENT') return null;
  if (['NORMAL', 'ADVISING'].includes(audience) && student.studentProfile.studentType !== audience)
    return null;
  if (audience === 'COORDINATOR' && recipient.role !== 'COORDINATOR') return null;
  if (audience === 'ADVISOR' && !expectedAdvisorId) return null;
  if (
    expectedAdvisorId &&
    (recipient.role !== 'ADVISOR' ||
      !recipient.advisorProfile?.isInAdvisingSystem ||
      String(student.studentProfile.assignedAdvisor) !== String(recipient._id))
  )
    return null;
  if (recipient.role === 'STUDENT' && String(student._id) !== String(recipient._id)) return null;
  return delivery.payload;
}

// REQ-117–121: the DB lease covers multiple server processes; in-app writes are transactional.
export async function drainNotificationDeliveries({ now, send = sendEmail, limit = 100 } = {}) {
  let handled = 0;
  for (; handled < limit; handled++) {
    // A batch may take minutes; each claim needs a fresh lease, eligibility check and retry clock.
    const deliveryNow = now ?? new Date();
    const leaseId = randomUUID();
    const delivery = await NotificationDelivery.findOneAndUpdate(
      {
        state: 'PENDING',
        nextAttemptAt: { $lte: deliveryNow },
        $or: [{ leaseUntil: { $exists: false } }, { leaseUntil: { $lte: deliveryNow } }],
      },
      {
        $set: { leaseId, leaseUntil: new Date(deliveryNow.getTime() + 120_000) },
        $inc: { attempts: 1 },
      },
      { returnDocument: 'after', sort: { nextAttemptAt: 1, _id: 1 } },
    );
    if (!delivery) break;
    const guard = { _id: delivery._id, state: 'PENDING', leaseId };
    try {
      const recipient = await User.findById(delivery.recipient);
      const payload = await resolvePayload(delivery, recipient, deliveryNow);
      if (!payload) {
        await NotificationDelivery.updateOne(guard, {
          $set: { state: 'CANCELLED' },
          $unset: { leaseId: 1, leaseUntil: 1 },
        });
        continue;
      }
      if (delivery.channel === 'EMAIL') {
        const result = await send(payload);
        if (!result.delivered)
          throw Object.assign(new Error('Email transport unavailable'), { code: 'SMTP_DISABLED' });
        await NotificationDelivery.updateOne(guard, {
          $set: { state: 'DELIVERED', deliveredAt: now ?? new Date() },
          $unset: { leaseId: 1, leaseUntil: 1, lastErrorCode: 1 },
        });
      } else {
        await NotificationDelivery.db.transaction(async (session) => {
          const claimed = await NotificationDelivery.updateOne(
            guard,
            {
              $set: { state: 'DELIVERED', deliveredAt: now ?? new Date() },
              $unset: { leaseId: 1, leaseUntil: 1, lastErrorCode: 1 },
            },
            { session },
          );
          if (claimed.modifiedCount !== 1) return;
          await Notification.create(
            [
              {
                user: recipient._id,
                type: delivery.eventType,
                title: payload.title,
                message: payload.message,
                link: payload.link,
              },
            ],
            { session },
          );
        });
      }
    } catch (error) {
      // Transport messages can contain credentials; persist only a bounded known-safe code.
      const safeCodes = [
        'SMTP_DISABLED',
        'EAUTH',
        'ENOTFOUND',
        'ETIMEDOUT',
        'ECONNECTION',
        'ECONNREFUSED',
        'ESOCKET',
      ];
      const code = safeCodes.includes(error?.code) ? error.code : 'DELIVERY_FAILED';
      const retryMs = Math.min(3_600_000, 60_000 * 2 ** Math.min(delivery.attempts - 1, 6));
      await NotificationDelivery.updateOne(guard, {
        $set: {
          lastErrorCode: code,
          nextAttemptAt: new Date((now ?? new Date()).getTime() + retryMs),
        },
        $unset: { leaseId: 1, leaseUntil: 1 },
      });
    }
  }
  return handled;
}
