import { AppError } from '../../utils/AppError.js';

const TRANSITIONS = Object.freeze({
  accept: { from: ['PENDING'], to: 'ACCEPTED', label: 'accepted' },
  decline: { from: ['PENDING'], to: 'DECLINED', label: 'declined' },
  studentCancel: { from: ['PENDING', 'ACCEPTED'], to: 'CANCELLED', label: 'cancelled' },
  tutorCancel: { from: ['ACCEPTED'], to: 'CANCELLED', label: 'cancelled' },
  complete: { from: ['ACCEPTED'], to: 'COMPLETED', label: 'completed' },
  reschedule: { from: ['PENDING', 'ACCEPTED'], to: 'PENDING', label: 'rescheduled' },
});

export function transitionSession(session, action) {
  const rule = TRANSITIONS[action];
  if (!rule) throw new TypeError(`Unknown tutoring session action: ${action}`);
  if (!rule.from.includes(session.status))
    throw new AppError(
      409,
      `A ${String(session.status).toLowerCase()} session cannot be ${rule.label}`,
    );
  session.status = rule.to;
  return session;
}

export const SESSION_TRANSITIONS = TRANSITIONS;
