import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

// REQ-14: reassignment leaves schedules, requests, plans and previous actions untouched.
export async function assignAdvisor(studentId, advisorId) {
  const student = await User.findOne({ _id: studentId, role: ROLES.STUDENT }).select(
    'studentProfile.studentType studentProfile.assignedAdvisor',
  );
  if (!student) throw new AppError(404, 'Student not found');
  if (student.studentProfile?.studentType !== STUDENT_TYPES.ADVISING) {
    throw new AppError(409, 'Only Advising Students can be assigned an Advisor');
  }
  const advisor = await User.findOne({ _id: advisorId, role: ROLES.ADVISOR }).select(
    'advisorProfile.isInAdvisingSystem',
  );
  if (!advisor) throw new AppError(404, 'Advisor not found');
  if (!advisor.advisorProfile?.isInAdvisingSystem) {
    throw new AppError(409, 'Add this Advisor to the advising system before assigning them');
  }
  const updated = await User.findOneAndUpdate(
    {
      _id: studentId,
      role: ROLES.STUDENT,
      'studentProfile.studentType': STUDENT_TYPES.ADVISING,
      'studentProfile.assignedAdvisor': student.studentProfile.assignedAdvisor ?? null,
    },
    { $set: { 'studentProfile.assignedAdvisor': advisorId } },
    { returnDocument: 'after', runValidators: true },
  ).select('_id');
  if (!updated) throw new AppError(409, 'The student changed. Refresh and try again');
  return updated;
}
