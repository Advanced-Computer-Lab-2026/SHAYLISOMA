import { RESULT_PERIODS, RESULT_STATUSES, ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import { CourseResult } from '../../models/CourseResult.js';
import { User } from '../../models/User.js';
import { AppError } from '../../utils/AppError.js';
import { GRADE_POINTS, PEER_BRIDGE_SETTINGS_KEY } from './peerBridge.constants.js';
import { PeerBridgeSettings } from './models/PeerBridgeSettings.js';
import { PeerBridgeTutorProfile } from './models/PeerBridgeTutorProfile.js';

const FINAL_STATUSES = [RESULT_STATUSES.PASSED, RESULT_STATUSES.FAILED, RESULT_STATUSES.UNATTENDED];
const PERIOD_ORDER = Object.values(RESULT_PERIODS);

function compareAttempts(first, second) {
  const yearOrder = String(first.academicYear).localeCompare(String(second.academicYear));
  if (yearOrder) return yearOrder;

  const firstPeriod = PERIOD_ORDER.indexOf(first.period);
  const secondPeriod = PERIOD_ORDER.indexOf(second.period);
  if (firstPeriod !== secondPeriod) return firstPeriod - secondPeriod;

  return new Date(first.createdAt ?? 0).getTime() - new Date(second.createdAt ?? 0).getTime();
}

export async function getSettings() {
  try {
    return await PeerBridgeSettings.findOneAndUpdate(
      { key: PEER_BRIDGE_SETTINGS_KEY },
      { $setOnInsert: { key: PEER_BRIDGE_SETTINGS_KEY } },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    // Two first requests may race to create the singleton; the unique index keeps one record.
    if (error.code === 11000) return PeerBridgeSettings.findOne({ key: PEER_BRIDGE_SETTINGS_KEY });
    throw error;
  }
}

export async function updateSettings(input) {
  const settings = await getSettings();
  return PeerBridgeSettings.findOneAndUpdate(
    { _id: settings._id },
    { $set: input },
    { returnDocument: 'after', runValidators: true },
  );
}

function summarizeEligibility(student, results, settings) {
  const periods = new Set();
  const attemptsByCourse = new Map();

  for (const result of results) {
    periods.add(`${result.academicYear}:${result.period}`);
    const courseId = String(result.course?._id ?? result.course);
    if (!courseId || courseId === 'undefined') continue;
    const attempts = attemptsByCourse.get(courseId) ?? [];
    attempts.push(result);
    attemptsByCourse.set(courseId, attempts);
  }

  const completedPeriods = periods.size;
  const hasPeriodRequirement = completedPeriods >= settings.minimumCompletedPeriods;
  const eligibleCourses = [];

  if (hasPeriodRequirement) {
    for (const attempts of attemptsByCourse.values()) {
      attempts.sort(compareAttempts);
      const latest = attempts.at(-1);
      const gradePoints = GRADE_POINTS[latest?.grade];
      if (
        latest?.status === RESULT_STATUSES.PASSED &&
        gradePoints !== undefined &&
        gradePoints <= GRADE_POINTS[settings.minimumTutorGrade] &&
        latest.course &&
        typeof latest.course === 'object'
      ) {
        eligibleCourses.push({
          _id: latest.course._id,
          code: latest.course.code,
          name: latest.course.name,
          grade: latest.grade,
          gradePoints,
          academicYear: latest.academicYear,
          period: latest.period,
          attempts: attempts.length,
        });
      }
    }
  }

  eligibleCourses.sort((first, second) => first.code.localeCompare(second.code));
  return {
    student: {
      _id: student._id,
      fullName: student.fullName,
      email: student.email,
      studentId: student.studentProfile?.studentId,
      major: student.studentProfile?.major,
    },
    completedPeriods,
    minimumCompletedPeriods: settings.minimumCompletedPeriods,
    eligible: eligibleCourses.length > 0,
    eligibleCourses,
  };
}

async function evaluateStudents(students, settings) {
  if (!students.length) return [];
  const studentIds = students.map((student) => student._id);
  const results = await CourseResult.find({
    student: { $in: studentIds },
    status: { $in: FINAL_STATUSES },
  })
    .select('student course academicYear period grade status createdAt')
    .populate({ path: 'course', select: 'code name' })
    .lean();

  const resultsByStudent = new Map();
  for (const result of results) {
    const studentId = String(result.student);
    const studentResults = resultsByStudent.get(studentId) ?? [];
    studentResults.push(result);
    resultsByStudent.set(studentId, studentResults);
  }

  return students.map((student) =>
    summarizeEligibility(student, resultsByStudent.get(String(student._id)) ?? [], settings),
  );
}

export async function listEligibleStudents() {
  const [settings, students] = await Promise.all([
    getSettings(),
    User.find({
      role: ROLES.STUDENT,
      isActive: true,
      'studentProfile.studentType': STUDENT_TYPES.NORMAL,
    })
      .select('fullName email studentProfile.studentId studentProfile.major')
      .sort({ fullName: 1 })
      .lean(),
  ]);
  const candidates = await evaluateStudents(students, settings);
  return candidates.filter((candidate) => candidate.eligible);
}

export async function getMyEligibility(studentId) {
  const [settings, student] = await Promise.all([
    getSettings(),
    User.findOne({
      _id: studentId,
      role: ROLES.STUDENT,
      isActive: true,
      'studentProfile.studentType': STUDENT_TYPES.NORMAL,
    }).select('fullName email studentProfile.studentId studentProfile.major'),
  ]);
  if (!student) throw new AppError(404, 'Student not found');
  const [eligibility] = await evaluateStudents([student], settings);
  return eligibility;
}

export async function getMyTutorProfile(studentId) {
  const profile = await PeerBridgeTutorProfile.findOne({ student: studentId })
    .populate({ path: 'preferredCourses', select: 'code name' })
    .lean();
  return profile;
}

export async function volunteerAsTutor(studentId, input) {
  const eligibility = await getMyEligibility(studentId);
  if (!eligibility.eligible)
    throw new AppError(403, 'You must meet the tutor criteria before volunteering');
  const eligibleCourseIds = new Set(
    eligibility.eligibleCourses.map((course) => String(course._id)),
  );
  if (input.preferredCourses.some((courseId) => !eligibleCourseIds.has(String(courseId)))) {
    throw new AppError(
      400,
      'Choose only courses where your latest final result meets the tutor criteria',
    );
  }

  return PeerBridgeTutorProfile.findOneAndUpdate(
    { student: studentId },
    {
      $set: {
        preferredCourses: input.preferredCourses,
        availability: input.availability,
        isVolunteering: true,
      },
      $setOnInsert: { student: studentId, volunteeredAt: new Date() },
    },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  ).populate({ path: 'preferredCourses', select: 'code name' });
}

export async function stopVolunteering(studentId) {
  await PeerBridgeTutorProfile.findOneAndDelete({ student: studentId });
  return { stopped: true };
}
