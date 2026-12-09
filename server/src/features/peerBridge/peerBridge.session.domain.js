import { AppError } from '../../utils/AppError.js';

const TRANSITIONS = Object.freeze({
  accept: { from: ['PENDING'], to: 'ACCEPTED', label: 'accepted' },
  decline: { from: ['PENDING'], to: 'DECLINED', label: 'declined' },
  studentCancel: { from: ['PENDING', 'ACCEPTED'], to: 'CANCELLED', label: 'cancelled' },
  tutorCancel: { from: ['ACCEPTED'], to: 'CANCELLED', label: 'cancelled' },
  complete: { from: ['ACCEPTED'], to: 'COMPLETED', label: 'completed' },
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

export function assertFeedbackAllowed(session, submittedBy) {
  const isStudent = String(session.student) === String(submittedBy);
  const isTutor = String(session.tutor) === String(submittedBy);
  if (!isStudent && !isTutor)
    throw new AppError(403, 'Only a session participant can submit feedback');
  if (session.status !== 'COMPLETED')
    throw new AppError(409, 'Feedback is available only after the session is completed');
  if (!session.endsAt || new Date(session.endsAt).getTime() > Date.now())
    throw new AppError(409, 'Feedback can be submitted only after the scheduled session end time');
  return isStudent ? 'STUDENT' : 'TUTOR';
}

export function assertAssignedAdvisor(student, advisorId) {
  if (String(student?.studentProfile?.assignedAdvisor) !== String(advisorId))
    throw new AppError(403, 'You can recommend tutoring only to your assigned Advising Students');
  return true;
}

export const SESSION_TRANSITIONS = TRANSITIONS;
