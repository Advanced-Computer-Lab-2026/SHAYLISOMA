import { isDelegatorEvaluationEmail } from '../utils/delegatorEvaluationIdentity.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { Course } from '../models/Course.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { ExitExamRequest } from '../models/ExitExamRequest.js';
import { Notification } from '../models/Notification.js';
import { Slot } from '../models/Slot.js';
import { User } from '../models/User.js';
import { getAdvisingSummary } from './advisingEligibility.service.js';
import * as advisorEmailService from './advisorEmail.service.js';
import * as advisorStudentsService from './advisorStudents.service.js';
import { getEligibleSwapGroups } from './eligibleSwapGroups.service.js';
import * as extraHoursReviewService from './extraHoursReview.service.js';
import * as graduationPlanService from './graduationPlan.service.js';
import * as profileService from './profile.service.js';
import * as scheduleTemplateService from './scheduleTemplate.service.js';
import { getCurrentSchedule } from './scheduleView.service.js';
import { getMyPreferences, getStudentPreferences } from './schedulingPreference.service.js';
import * as slotChangeRequestService from './slotChangeRequest.service.js';
import * as studentService from './student.service.js';
import * as walletService from './wallet.service.js';

const KEY_DATE_FIELDS =
  'season academicYear startDate teachingStartDate advisingDeadline swapDeadline teachingEndDate';

const ADMIN_DETAIL_LIMIT = 24;
const TO_BUILD = ['REOPENED', 'CHANGE_REQUEST_PENDING', 'NOT_STARTED', 'DRAFT'];
const TO_PROCESS = ['READY_TO_PROCESS', 'DEFERRED_TO_NEXT_INSTALLMENT'];

const statusOf = (student) => student.studentProfile?.workflowStatus ?? 'NOT_STARTED';
const updatedOf = (student) => student.studentProfile?.workflowUpdatedAt;
const oldestFirst = (a, b) => new Date(updatedOf(a) ?? 0) - new Date(updatedOf(b) ?? 0);

async function currentKeyDates() {
  const doc = await AcademicTerm.findOne({ isCurrent: true }).select(KEY_DATE_FIELDS);
  return doc ? doc.toJSON() : null;
}

async function getAdminHome() {
  const [termDocs, courseCount, groupedUsers] = await Promise.all([
    AcademicTerm.find().sort({ startDate: -1, _id: -1 }),
    Course.countDocuments(),
    User.aggregate([
      {
        $group: {
          _id: {
            role: '$role',
            isActive: '$isActive',
            studentType: '$studentProfile.studentType',
            workflowStatus: '$studentProfile.workflowStatus',
          },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const counts = {
    accounts: 0,
    active: 0,
    inactive: 0,
    studentAccounts: 0,
    advisorAccounts: 0,
    normal: 0,
    normalIdle: 0,
    advising: 0,
    advisingDone: 0,
  };

  for (const row of groupedUsers) {
    const { role, isActive, studentType, workflowStatus } = row._id;
    const n = row.count;
    counts.accounts += n;
    if (isActive === true) counts.active += n;
    else if (isActive === false) counts.inactive += n;
    if (role === ROLES.STUDENT) {
      counts.studentAccounts += n;
      if (studentType === STUDENT_TYPES.NORMAL) {
        counts.normal += n;
        if ((workflowStatus ?? 'NOT_STARTED') === 'NOT_STARTED') counts.normalIdle += n;
      } else if (studentType === STUDENT_TYPES.ADVISING) {
        counts.advising += n;
        if (workflowStatus === 'PROCESSED') counts.advisingDone += n;
      }
    } else if (role === ROLES.ADVISOR) {
      counts.advisorAccounts += n;
    }
  }

  const terms = termDocs.map((doc) => doc.toJSON());
  const currentTerm = terms.find((t) => t.isCurrent) ?? null;
  const nextTerm =
    terms
      .filter(
        (t) =>
          !t.isCurrent && (!currentTerm || new Date(t.startDate) > new Date(currentTerm.startDate)),
      )
      .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0] ?? null;

  const [offerings, nextOfferingsCount] = await Promise.all([
    currentTerm
      ? CourseOffering.find({ term: currentTerm._id }).sort({ createdAt: -1, _id: -1 }).lean()
      : Promise.resolve([]),
    nextTerm ? CourseOffering.countDocuments({ term: nextTerm._id }) : Promise.resolve(0),
  ]);

  const offeringCount = offerings.length;
  const unpublished = offerings.filter((o) => !o.isPublished);
  const unpublishedCount = unpublished.length;
  const slice = unpublished.slice(0, ADMIN_DETAIL_LIMIT);

  let unpublishedDetails = [];
  if (slice.length > 0) {
    const [courseDocs, slotDocs] = await Promise.all([
      Course.find({ _id: { $in: slice.map((o) => o.course) } }).lean(),
      Slot.find({ offering: { $in: slice.map((o) => o._id) } })
        .sort({ type: 1, groupNumber: 1 })
        .lean(),
    ]);
    const coursesById = new Map(courseDocs.map((c) => [String(c._id), c]));
    const slotsByOffering = new Map();
    for (const slot of slotDocs) {
      const key = String(slot.offering);
      if (!slotsByOffering.has(key)) slotsByOffering.set(key, []);
      slotsByOffering.get(key).push(slot);
    }
    unpublishedDetails = slice.map((offering) => ({
      offering: { ...offering, slots: slotsByOffering.get(String(offering._id)) ?? [] },
      course: coursesById.get(String(offering.course)) ?? null,
    }));
  }

  return {
    role: ROLES.ADMIN,
    term: currentTerm,
    terms,
    courseCount,
    offeringCount,
    unpublishedCount,
    unpublishedDetails,
    counts,
    nextOfferingsCount,
  };
}

async function getCoordinatorHome(user) {
  const [term, studentsRes, extra, plansRes, exits, slotsRes, groupsRes] = await Promise.all([
    currentKeyDates(),
    studentService.listStudents({ studentType: STUDENT_TYPES.ADVISING, limit: 100 }),
    extraHoursReviewService.listPendingForCoordinatorHome(user),
    graduationPlanService.listPlans(user, { status: 'SUBMITTED', limit: 100 }),
    ExitExamRequest.find({ status: 'PENDING' })
      .sort({ createdAt: -1, _id: -1 })
      .limit(100)
      .populate('course', 'code name')
      .populate('student', 'fullName studentProfile.studentId')
      .populate('advisor', 'fullName email')
      .lean(),
    slotChangeRequestService.listStaffSlotChangeRequests(user, { status: 'PENDING', limit: 100 }),
    scheduleTemplateService.listTemplates({ limit: 100 }, { includeSeatCounts: false }),
  ]);

  return {
    role: ROLES.COORDINATOR,
    term,
    students: studentsRes.data,
    studentsTotal: studentsRes.meta?.total ?? studentsRes.data.length,
    extra,
    plans: plansRes.data,
    exits,
    slots: slotsRes.data,
    groups: groupsRes.data,
  };
}

async function getAdvisorHome(user) {
  const isMember = user.advisorProfile?.isInAdvisingSystem === true;
  const emptyList = { data: [], meta: { total: 0 } };
  if (isDelegatorEvaluationEmail(user.email)) {
    return {
      role: ROLES.ADVISOR,
      term: await currentKeyDates(),
      emails: [],
      emailTotal: 0,
      students: [],
      slots: [],
      slotTotal: 0,
      plans: [],
      firstId: null,
      firstSummary: null,
      firstPreference: null,
    };
  }

  const studentsFocusPromise = isMember
    ? advisorStudentsService
        .listAdvisingStudents({ advisor: user._id, limit: 100 })
        .then(async (mineRes) => {
          const students = mineRes.data ?? [];
          const toBuild = students
            .filter((s) => TO_BUILD.includes(statusOf(s)))
            .sort(
              (a, b) =>
                TO_BUILD.indexOf(statusOf(a)) - TO_BUILD.indexOf(statusOf(b)) || oldestFirst(a, b),
            );
          const toProcess = students.filter((s) => TO_PROCESS.includes(statusOf(s)));
          const first = toBuild[0] ?? toProcess.sort(oldestFirst)[0] ?? null;

          let firstSummary = null;
          let firstPreference = null;
          if (first) {
            const [summary, prefs] = await Promise.all([
              getAdvisingSummary(String(first._id), user).catch(() => null),
              getStudentPreferences(user, String(first._id)).catch(() => null),
            ]);
            firstSummary = summary;
            firstPreference = prefs?.preference ?? null;
          }
          return { students, first, firstSummary, firstPreference };
        })
    : Promise.resolve({ students: [], first: null, firstSummary: null, firstPreference: null });

  const [term, emailsRes, studentsFocus, slotsRes, plansRes] = await Promise.all([
    currentKeyDates(),
    advisorEmailService.listAdvisorEmails(user._id, { page: 1 }),
    studentsFocusPromise,
    isMember
      ? slotChangeRequestService.listStaffSlotChangeRequests(user, {
          status: 'PENDING',
          limit: 100,
        })
      : Promise.resolve(emptyList),
    isMember ? graduationPlanService.listPlans(user, { limit: 100 }) : Promise.resolve(emptyList),
  ]);

  return {
    role: ROLES.ADVISOR,
    term,
    emails: emailsRes.data,
    emailTotal: emailsRes.meta?.total ?? emailsRes.data.length,
    students: studentsFocus.students,
    slots: slotsRes.data,
    slotTotal: slotsRes.meta?.total ?? slotsRes.data.length,
    plans: plansRes.data,
    firstId: studentsFocus.first ? String(studentsFocus.first._id) : null,
    firstSummary: studentsFocus.firstSummary,
    firstPreference: studentsFocus.firstPreference,
  };
}

async function getStudentHome(user) {
  const advising = user.studentProfile?.studentType === STUDENT_TYPES.ADVISING;

  const [term, profile, schedule, unread, recent, unreadCount, eligible, wallet, txRes, prefs] =
    await Promise.all([
      currentKeyDates(),
      profileService.getMyProfile(user._id),
      getCurrentSchedule(user._id, user).catch(() => null),
      Notification.find({ user: user._id, isRead: false })
        .sort({ createdAt: -1, _id: -1 })
        .limit(3),
      Notification.find({ user: user._id }).sort({ createdAt: -1, _id: -1 }).limit(10),
      Notification.countDocuments({ user: user._id, isRead: false }),
      advising ? Promise.resolve(null) : getEligibleSwapGroups(user).catch(() => null),
      advising ? walletService.getMyBalance(user._id).catch(() => null) : Promise.resolve(null),
      advising
        ? walletService.listMyTransactions(user._id, { limit: 1 }).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
      advising ? getMyPreferences(user).catch(() => null) : Promise.resolve(null),
    ]);

  return {
    role: ROLES.STUDENT,
    term,
    profile,
    schedule,
    unread,
    unreadMeta: { page: 1, limit: 3, total: unreadCount, unreadCount },
    recent,
    eligibleGroups: eligible?.groups ?? [],
    wallet,
    latestTx: txRes.data?.[0] ?? null,
    preference: prefs?.preference ?? null,
  };
}

/** Consolidated read-only data loader for each role's Home dashboard. */
export async function getHome(user) {
  if (user.role === ROLES.ADMIN) return getAdminHome();
  if (user.role === ROLES.COORDINATOR) return getCoordinatorHome(user);
  if (user.role === ROLES.ADVISOR) return getAdvisorHome(user);
  return getStudentHome(user);
}
