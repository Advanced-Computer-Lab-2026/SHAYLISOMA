import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { queueDelivery } from './notificationPublisher.service.js';

// REQ-14: reassignment leaves schedules, requests, plans and previous actions untouched.
export async function assignAdvisor(studentId, advisorId) {
  return User.db.transaction(async (session) => {
    const student = await User.findOne({ _id: studentId, role: ROLES.STUDENT }, null, {
      session,
    }).select(
      'fullName studentProfile.studentId studentProfile.studentType studentProfile.assignedAdvisor studentProfile.advisorHistory',
    );
    if (!student) throw new AppError(404, 'Student not found');
    if (student.studentProfile?.studentType !== STUDENT_TYPES.ADVISING) {
      throw new AppError(409, 'Only Advising Students can be assigned an Advisor');
    }
    const advisor = await User.findOne({ _id: advisorId, role: ROLES.ADVISOR }, null, {
      session,
    }).select('advisorProfile.isInAdvisingSystem isActive');
    if (!advisor) throw new AppError(404, 'Advisor not found');
    if (!advisor.advisorProfile?.isInAdvisingSystem) {
      throw new AppError(409, 'Add this Advisor to the advising system before assigning them');
    }
    if (advisor.isActive === false) {
      throw new AppError(
        409,
        'This advisor account is deactivated and cannot be assigned students',
      );
    }
    // REQ-12/14: a real version write serializes assignment with removal/deactivation.
    const guard = await User.updateOne(
      {
        _id: advisorId,
        role: ROLES.ADVISOR,
        isActive: true,
        'advisorProfile.isInAdvisingSystem': true,
      },
      { $inc: { __v: 1 } },
      { session },
    );
    if (guard.matchedCount !== 1) {
      throw new AppError(409, 'This Advisor changed. Refresh and try again');
    }
    const previousAdvisor = student.studentProfile.assignedAdvisor;
    // REQ-14 / REQ-119: refuse reassigning the current Advisor so no no-op write or duplicate alert occurs.
    if (previousAdvisor && String(previousAdvisor) === String(advisorId)) {
      throw new AppError(
        409,
        'This Advisor is already assigned to this student. Choose a different Advisor.',
      );
    }
    const assignedAt = new Date();
    const history = Array.from(student.studentProfile.advisorHistory ?? [], (entry) =>
      entry.toObject ? entry.toObject() : { ...entry },
    );
    const openEntries = history.filter((entry) => entry.to === null || entry.to === undefined);
    if (
      openEntries.length > 1 ||
      openEntries.some((entry) => String(entry.advisor) !== String(previousAdvisor))
    ) {
      throw new AppError(409, 'The student changed. Refresh and try again');
    }
    const nextHistory = history.map((entry) =>
      entry.to === null || entry.to === undefined ? { ...entry, to: assignedAt } : entry,
    );
    // Legacy assignments have no known start; never infer it from User timestamps.
    if (previousAdvisor && openEntries.length === 0) {
      nextHistory.push({ advisor: previousAdvisor, from: null, to: assignedAt });
    }
    nextHistory.push({ advisor: advisorId, from: assignedAt, to: null });
    const update = {
      $set: {
        'studentProfile.assignedAdvisor': advisorId,
        'studentProfile.advisorHistory': nextHistory,
      },
    };
    const updated = await User.findOneAndUpdate(
      {
        _id: studentId,
        role: ROLES.STUDENT,
        'studentProfile.studentType': STUDENT_TYPES.ADVISING,
        'studentProfile.assignedAdvisor': student.studentProfile.assignedAdvisor ?? null,
        // Comparing history also catches A -> B -> A races before this write.
        ...(history.length
          ? { 'studentProfile.advisorHistory': history }
          : {
              $or: [
                { 'studentProfile.advisorHistory': { $exists: false } },
                { 'studentProfile.advisorHistory': [] },
              ],
            }),
      },
      update,
      { returnDocument: 'after', runValidators: true, session },
    ).select('_id');
    if (!updated) throw new AppError(409, 'The student changed. Refresh and try again');
    // REQ-119: the assignment and its alert commit together; same-advisor no-op returns above.
    await queueDelivery(
      {
        eventKey: `ADVISOR_ASSIGNED:${studentId}:${nextHistory.length}:${advisorId}`,
        recipient: advisorId,
        channel: 'IN_APP',
        eventType: 'ADVISOR_ASSIGNED',
        payload: {
          title: 'Advising student assigned',
          message: `${student.fullName} (${student.studentProfile.studentId}) has been assigned to you.`,
          studentId: String(studentId),
          expectedAdvisorId: String(advisorId),
          link: `/advising-students/${studentId}`,
        },
      },
      session,
    );
    return updated;
  });
}
