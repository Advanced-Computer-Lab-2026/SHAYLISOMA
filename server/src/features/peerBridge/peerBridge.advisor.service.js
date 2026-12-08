import { AcademicTerm } from '../../models/AcademicTerm.js';
import { CourseResult } from '../../models/CourseResult.js';
import { Notification } from '../../models/Notification.js';
import { User } from '../../models/User.js';
import { RESULT_STATUSES, ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import { AppError } from '../../utils/AppError.js';
import { PeerBridgeTutorProfile } from './models/PeerBridgeTutorProfile.js';
import { PeerBridgeSession } from './models/PeerBridgeSession.js';
import { PeerBridgeFeedback } from './models/PeerBridgeFeedback.js';
import { PeerBridgeAdvisorRecommendation } from './models/PeerBridgeAdvisorRecommendation.js';
import * as eligibilityService from './peerBridge.service.js';
import * as recommendationService from './peerBridge.recommendation.service.js';
import { assertAssignedAdvisor } from './peerBridge.session.domain.js';

const FINAL_STATUSES = [RESULT_STATUSES.PASSED, RESULT_STATUSES.FAILED, RESULT_STATUSES.UNATTENDED];
const PERIOD_ORDER = {
  WINTER: 0,
  SPRING: 1,
  SUMMER: 2,
  FIRST_MAKEUP: 3,
  SECOND_MAKEUP: 4,
};

function academicRank(year, period) {
  const startYear = Number(String(year).slice(0, 4));
  return Number.isFinite(startYear) ? startYear * 10 + (PERIOD_ORDER[period] ?? 0) : 0;
}

async function tutorableCourses() {
  const [profiles, eligibleStudents] = await Promise.all([
    PeerBridgeTutorProfile.find({ isVolunteering: true })
      .populate({ path: 'student', select: 'fullName studentProfile.studentId' })
      .populate({ path: 'preferredCourses', select: 'code name' })
      .lean(),
    eligibilityService.listEligibleStudents(),
  ]);
  const eligibleByStudent = new Map(
    eligibleStudents.map((item) => [
      String(item.student._id),
      new Set(item.eligibleCourses.map((course) => String(course._id))),
    ]),
  );
  const courses = new Map();
  for (const profile of profiles) {
    if (!profile.student) continue;
    const eligible = eligibleByStudent.get(String(profile.student._id)) ?? new Set();
    for (const course of profile.preferredCourses) {
      if (!eligible.has(String(course._id))) continue;
      const entry = courses.get(String(course._id)) ?? {
        _id: course._id,
        code: course.code,
        name: course.name,
        tutors: [],
      };
      entry.tutors.push(profile.student);
      courses.set(String(course._id), entry);
    }
  }
  return [...courses.values()].sort((a, b) => a.code.localeCompare(b.code));
}

async function tutoredCourseGrades(studentIds, sessions) {
  const completed = sessions.filter((item) => item.status === 'COMPLETED');
  if (!completed.length) return new Map();
  const [results, terms] = await Promise.all([
    CourseResult.find({
      student: { $in: studentIds },
      status: { $in: FINAL_STATUSES },
    })
      .populate({ path: 'course', select: 'code name' })
      .lean(),
    AcademicTerm.find({}).select('academicYear season startDate endDate').lean(),
  ]);
  const termForSession = (session) => {
    const date = new Date(session.startsAt);
    const containing = terms.find(
      (term) => date >= new Date(term.startDate) && date <= new Date(term.endDate),
    );
    if (containing) return containing;
    return [...terms].sort(
      (first, second) =>
        Math.abs(new Date(first.startDate) - date) - Math.abs(new Date(second.startDate) - date),
    )[0];
  };
  const resultsByKey = new Map();
  for (const result of results) {
    const key = `${result.student}:${result.course?._id}`;
    resultsByKey.set(key, [...(resultsByKey.get(key) ?? []), result]);
  }
  const sessionsByKey = new Map();
  for (const item of completed) {
    const key = `${item.student}:${item.course?._id ?? item.course}`;
    sessionsByKey.set(key, [...(sessionsByKey.get(key) ?? []), item]);
  }
  const output = new Map();
  for (const [key, courseSessions] of sessionsByKey) {
    courseSessions.sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
    const firstSession = courseSessions[0];
    const rows = (resultsByKey.get(key) ?? [])
      .map((result) => ({ result, rank: academicRank(result.academicYear, result.period) }))
      .sort((a, b) => a.rank - b.rank);
    const term = termForSession(firstSession);
    const rank = term ? academicRank(term.academicYear, term.season) : 0;
    const before = rows.filter((item) => item.rank < rank).at(-1)?.result;
    const after = rows.find((item) => item.rank > rank)?.result;
    const course = firstSession.course;
    output.set(key, {
      course: course?._id ? course : null,
      courseCode: course?.code ?? '',
      courseName: course?.name ?? '',
      gradeBefore: before?.grade ?? null,
      gradeAfter: after?.grade ?? null,
      sessionDate: firstSession.startsAt,
    });
  }
  return output;
}

export async function listAdvisorMonitoring(advisorId) {
  const [students, courses] = await Promise.all([
    User.find({
      role: ROLES.STUDENT,
      isActive: true,
      'studentProfile.studentType': STUDENT_TYPES.ADVISING,
      'studentProfile.assignedAdvisor': advisorId,
    })
      .select('fullName email studentProfile.studentId studentProfile.major')
      .sort({ fullName: 1 })
      .lean(),
    tutorableCourses(),
  ]);
  if (!students.length) return { students: [], courses };
  const studentIds = students.map((student) => student._id);
  const sessions = await PeerBridgeSession.find({ student: { $in: studentIds } })
    .populate({ path: 'course', select: 'code name' })
    .populate({ path: 'tutor', select: 'fullName' })
    .sort({ startsAt: -1 })
    .lean();
  const feedback = await PeerBridgeFeedback.find({
    student: { $in: studentIds },
    fromRole: 'STUDENT',
  }).lean();
  const grades = await tutoredCourseGrades(studentIds, sessions);
  const sessionsByStudent = new Map();
  for (const item of sessions) {
    const key = String(item.student);
    sessionsByStudent.set(key, [...(sessionsByStudent.get(key) ?? []), item]);
  }
  const feedbackByStudent = new Map();
  for (const item of feedback) {
    const key = String(item.student);
    feedbackByStudent.set(key, [...(feedbackByStudent.get(key) ?? []), item]);
  }
  const recommendationsByStudent = new Map(
    await Promise.all(
      students.map(async (student) => [
        String(student._id),
        await recommendationService.recommendCourses(student._id),
      ]),
    ),
  );
  return {
    courses,
    students: students.map((student) => {
      const studentSessions = sessionsByStudent.get(String(student._id)) ?? [];
      const studentFeedback = feedbackByStudent.get(String(student._id)) ?? [];
      const studentGrades = [...grades.entries()]
        .filter(([key]) => key.startsWith(`${student._id}:`))
        .map(([, grade]) => grade);
      const feedbackSessionIds = new Set(studentFeedback.map((item) => String(item.session)));
      return {
        student,
        recommendedCourses: recommendationsByStudent.get(String(student._id)) ?? [],
        requests: studentSessions,
        feedbackGiven: studentFeedback.map((item) => ({
          ...item,
          session: studentSessions.find((session) => String(session._id) === String(item.session)),
        })),
        tutoredCourses: studentGrades,
        counts: {
          requests: studentSessions.length,
          completed: studentSessions.filter((item) => item.status === 'COMPLETED').length,
          cancelled: studentSessions.filter((item) => item.status === 'CANCELLED').length,
          feedbackGiven: feedbackSessionIds.size,
        },
      };
    }),
  };
}

export async function recommendCourse(advisorId, studentId, input) {
  await PeerBridgeAdvisorRecommendation.init();
  const student = await User.findOne({
    _id: studentId,
    role: ROLES.STUDENT,
    isActive: true,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
  }).select('fullName studentProfile.assignedAdvisor');
  if (!student) throw new AppError(404, 'Advising Student not found');
  assertAssignedAdvisor(student, advisorId);
  const courses = await tutorableCourses();
  const course = courses.find((item) => String(item._id) === String(input.courseId));
  if (!course)
    throw new AppError(400, 'Choose a course that a currently eligible volunteer can teach');
  if (
    input.suggestedTutorId &&
    !course.tutors.some((tutor) => String(tutor._id) === String(input.suggestedTutorId))
  )
    throw new AppError(400, 'Choose an eligible volunteering tutor for this course');
  const priorRecommendation = await PeerBridgeAdvisorRecommendation.findOne({
    student: studentId,
    course: input.courseId,
  }).select('advisor note suggestedTutor').lean();
  const nextNote = input.note ?? '';
  const nextTutorId = input.suggestedTutorId ? String(input.suggestedTutorId) : null;
  const unchanged =
    priorRecommendation &&
    String(priorRecommendation.advisor) === String(advisorId) &&
    (priorRecommendation.note ?? '') === nextNote &&
    (priorRecommendation.suggestedTutor ? String(priorRecommendation.suggestedTutor) : null) === nextTutorId;
  const recommendation = await PeerBridgeAdvisorRecommendation.findOneAndUpdate(
    { student: studentId, course: input.courseId },
    {
      $set: {
        advisor: advisorId,
        note: nextNote,
        suggestedTutor: input.suggestedTutorId ?? null,
      },
      $setOnInsert: { student: studentId, course: input.courseId },
    },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  )
    .populate({ path: 'course', select: 'code name' })
    .populate({ path: 'suggestedTutor', select: 'fullName' });
  if (!unchanged)
    await Notification.create({
      user: studentId,
      type: 'ADVISOR_TUTORING_RECOMMENDATION',
      title: 'Your Advisor recommends a tutoring course',
      message: `${recommendation.course.code} is recommended. Open Find a tutor to request a session.`,
      link: '/find-a-tutor',
    });
  return recommendation;
}
