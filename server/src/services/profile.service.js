import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { academicStandingOf } from './advisingEligibility.service.js';

/**
 * REQ-4: the logged-in user's own profile, with only the fields that apply to their role.
 * Every user gets full name, GUC email and role. Students also get student ID, student type,
 * major, current semester, academic standing, assigned Advisor (Advising Students only) and
 * schedule status. The caller always passes req.user._id, so nobody can load another profile.
 */
export async function getMyProfile(userId) {
  const user = await User.findById(userId).populate(
    'studentProfile.assignedAdvisor',
    'fullName email',
  );
  if (!user) throw new AppError(404, 'Profile not found');

  // Built field by field (not the whole document) so a profile never shows data it shouldn't
  const profile = {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
  };

  if (user.role === ROLES.STUDENT && user.studentProfile) {
    const student = user.studentProfile;
    const advisor = student.assignedAdvisor;
    profile.studentProfile = {
      studentId: student.studentId,
      studentType: student.studentType,
      major: student.major,
      faculty: student.faculty,
      currentSemester: student.currentSemester,
      // REQ-59: probation follows the GPA (3.70 or above), the same rule everywhere
      academicStanding: academicStandingOf(student),
      // Normal Students have no advisor, so the field is left out for them ("when applicable")
      ...(student.studentType === STUDENT_TYPES.ADVISING && {
        assignedAdvisor: advisor ? { fullName: advisor.fullName, email: advisor.email } : null,
      }),
      // Schedule status = the derived workflow status (read here, written only by workflow.service)
      workflowStatus: student.workflowStatus,
      workflowUpdatedAt: student.workflowUpdatedAt,
    };
  }

  return profile;
}
