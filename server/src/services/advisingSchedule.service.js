// REQ-58
import { AcademicTerm } from '../models/AcademicTerm.js';
import { Course } from '../models/Course.js';
import { User } from '../models/User.js';
import { CourseResult } from '../models/CourseResult.js';
import { SchedulingPreference } from '../models/SchedulingPreference.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import {
  ADVISING_WORKFLOW_STATUSES,
  COURSE_TYPES,
  RESULT_STATUSES,
  ROLES,
  SCHEDULE_SOURCES,
  STUDENT_TYPES,
} from '../constants/enums.js';
import { creditHourAllowance } from '../constants/rules.js';
import { AppError } from '../utils/AppError.js';
import { EnrollmentCapacityError, observeCapacityFailure } from './enrollmentDemand.service.js';
import { scheduleItems, validateScheduleSlots } from './scheduleValidation.js';
import { mandatoryCandidates } from './transcript.service.js';
import { withScheduleCoverageWrite } from './schedulePreparationCoverage.service.js';
import { markAdvisingDraftSaved } from './workflow.service.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { Payment } from '../models/Payment.js';
import { DeferredCharge } from '../models/DeferredCharge.js';
import { excludeApprovedMandatoryRemovalCandidates } from './mandatoryCourseRemovalExceptions.service.js';
// Used inside functions only, so the two services may import each other
import {
  getBachelorEligibility,
  isOnProbation as isStudentOnProbation,
} from './advisingEligibility.service.js';

const S = ADVISING_WORKFLOW_STATUSES;
// The advisor builds or reworks the draft only in these statuses (REQ-6, REQ-58)
export const EDITABLE_STATUSES = [S.NOT_STARTED, S.DRAFT, S.REOPENED, S.CHANGE_REQUEST_PENDING];
/**
 * Why the draft can't be edited right now, or null when it can (shown read-only by the page).
 * REQ-6: once a draft is with the student, the coordinator or payment, editing it would silently
 * change what they are reviewing; Sprint 2 actions move it back (e.g. Reopened).
 * REQ-16/17: affected actions are blocked after the advising deadline.
 */
export function editLock(student, term, schedule, now = new Date()) {
  if (schedule?.processedAt)
    return 'This advising schedule has already been processed and cannot be edited';
  const status = student.studentProfile?.workflowStatus;
  if (status && !EDITABLE_STATUSES.includes(status))
    return `This advising schedule is ${READABLE_STATUS[status] ?? 'in review'} and can't be edited now`;
  if (term.advisingDeadline && now > new Date(term.advisingDeadline))
    return 'The advising deadline has passed. Advising schedules can no longer be changed';
  return null;
}

const READABLE_STATUS = {
  [S.READY_FOR_STUDENT_REVIEW]: 'with the student for review',
  [S.PENDING_APPROVAL]: 'waiting for coordinator approval',
  [S.AWAITING_PAYMENT_CHOICE]: "waiting for the student's payment choice",
  [S.DEFERRED_TO_NEXT_INSTALLMENT]: 'deferred to the next installment',
  [S.READY_TO_PROCESS]: 'approved and ready to process',
  [S.PROCESSED]: 'processed',
};

export function assertStaffViewer(viewer) {
  if (![ROLES.ADVISOR, ROLES.COORDINATOR].includes(viewer.role)) {
    throw new AppError(403, 'Only Advisors and Coordinators can manage advising schedules');
  }
}

export async function getCurrentTerm(session = null, boundTerm = null) {
  const query = AcademicTerm.findOne({ isCurrent: true, ...(boundTerm && { _id: boundTerm }) });
  if (session) query.session(session);
  const term = await query.select(
    'season academicYear teachingStartDate teachingEndDate advisingDeadline',
  );

  if (!term) {
    throw new AppError(409, 'There is no current academic term');
  }

  return term;
}

export async function getAdvisingStudent(studentId, session = null) {
  const query = User.findOne({
    _id: studentId,
    role: ROLES.STUDENT,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
  });
  if (session) query.session(session);
  const student = await query.select(
    'fullName email isActive studentProfile.studentId studentProfile.studentType studentProfile.major studentProfile.currentSemester studentProfile.academicStanding studentProfile.gpa studentProfile.workflowStatus',
  );

  if (!student) {
    throw new AppError(404, 'Advising student not found');
  }

  return student;
}

async function getPreferences(studentId, termId) {
  return SchedulingPreference.findOne({
    student: studentId,
    term: termId,
  }).lean();
}

async function getSelectedSlots(slotIds, termId) {
  const uniqueSlotIds = [...new Set(slotIds.map(String))];

  const slots = await Slot.find({
    _id: { $in: uniqueSlotIds },
    term: termId,
  })
    .populate(
      'course',
      'code name type creditHours lectureHours tutorialHours labHours prerequisites',
    )
    .populate('offering', 'course term eligibleGroups isPublished');

  if (slots.length !== uniqueSlotIds.length) {
    throw new AppError(409, 'One or more selected schedule slots could not be found');
  }

  const slotById = new Map(slots.map((slot) => [String(slot._id), slot]));

  return uniqueSlotIds.map((id) => slotById.get(id));
}

// A seat the student already holds (their saved draft) doesn't count against them
function validateCapacity(slots, heldSlotIds = new Set()) {
  for (const slot of slots) {
    if (!heldSlotIds.has(String(slot._id)) && slot.assignedCount >= slot.capacity) {
      throw new AppError(
        409,
        `${slot.course.code} ${slot.type.toLowerCase()} group ${slot.groupNumber} is full`,
      );
    }
  }
}

async function validatePrerequisites(studentId, courses) {
  const results = await CourseResult.find({
    student: studentId,
    status: RESULT_STATUSES.PASSED,
  })
    .populate('course', 'code')
    .select('course')
    .lean();

  const passedCodes = new Set(results.map((result) => result.course?.code).filter(Boolean));

  for (const course of courses) {
    for (const prerequisite of course.prerequisites ?? []) {
      if (!passedCodes.has(prerequisite)) {
        throw new AppError(409, `${course.code} requires prerequisite ${prerequisite}`);
      }
    }
  }
}

async function mandatoryCourseIds(studentId) {
  const results = await CourseResult.find({ student: studentId })
    .select('course status academicYear period')
    .lean();
  const candidates = await excludeApprovedMandatoryRemovalCandidates(
    studentId,
    mandatoryCandidates(results.map((result) => ({ ...result, course: { _id: result.course } }))),
  );
  return new Set(candidates.map((result) => String(result.course._id)));
}

// REQ-61: the failed/unattended courses the draft must include, with the course details the
// advisor needs to find them (the latest attempt of each course not passed since).
export async function mandatoryCourseResults(studentId) {
  const results = await CourseResult.find({ student: studentId })
    .populate('course', 'code name type creditHours prerequisites')
    .select('course status academicYear period grade')
    .lean();
  return excludeApprovedMandatoryRemovalCandidates(studentId, mandatoryCandidates(results));
}

// An advising schedule holds the student's semester courses plus failed/unattended courses
// from earlier semesters (REQ-61), so eligibility is checked here instead of per semester.
function validateAdvisingEligibility(student, slots, retakeIds) {
  const { major, currentSemester } = student.studentProfile;
  for (const slot of slots) {
    const retake = retakeIds.has(String(slot.course._id));
    // REQ-61: retakes relax the semester, never the major
    const eligible = slot.offering.eligibleGroups.some(
      (group) => group.major === major && (group.semester === currentSemester || retake),
    );
    if (!eligible)
      throw new AppError(
        409,
        `${slot.course.code} is not offered for this student's major and semester`,
      );
  }
}

async function validateMandatoryCourses(studentId, selectedCourses, termId) {
  // REQ-61: same rule as the transcript (not once passed later, one entry per course).
  // A course with no published offering this term can't be included, so it can't be demanded.
  const candidates = await excludeApprovedMandatoryRemovalCandidates(
    studentId,
    mandatoryCandidates(
      await CourseResult.find({ student: studentId })
        .populate('course', 'code')
        .select('course status academicYear period')
        .lean(),
    ),
  );
  const offered = new Set(
    (
      await CourseOffering.find({
        term: termId,
        isPublished: true,
        course: { $in: candidates.map((result) => result.course?._id).filter(Boolean) },
      }).select('course')
    ).map((offering) => String(offering.course)),
  );
  const unsuccessfulResults = candidates.filter(
    (result) => result.course && offered.has(String(result.course._id)),
  );

  const selectedCourseIds = new Set(selectedCourses.map((course) => String(course._id)));

  const missingMandatory = unsuccessfulResults.find(
    (result) => result.course && !selectedCourseIds.has(String(result.course._id)),
  );

  if (missingMandatory) {
    throw new AppError(
      409,
      `${missingMandatory.course?.code ?? 'A failed or unattended course'} must be included in the advising schedule`,
    );
  }
}

/**
 * REQ-63: the advisor ticks which failed/unattended courses go into the draft. A ticked course is
 * kept even before its groups are picked, and other courses wait until every mandatory course
 * that can be taken this term is in ("mandatory courses are selected before other courses").
 * Returns every course in the draft and which of them are mandatory.
 */
async function resolveMandatorySelection(student, termId, slotCourses, courseIds) {
  const mandatory = await mandatoryCourseResults(student._id);
  const mandatoryById = new Map(
    mandatory.map((result) => [String(result.course._id), result.course]),
  );

  // Only real mandatory courses (from the transcript, never from the client) join without groups
  for (const id of courseIds) {
    if (!mandatoryById.has(String(id))) {
      throw new AppError(
        409,
        'Only failed or unattended courses can be added before their groups. Other courses join the draft through their groups',
      );
    }
  }

  // REQ-27/61: a mandatory course can only be taken with a published offering for the major
  const offeredIds = new Set(
    (
      await CourseOffering.find({
        term: termId,
        isPublished: true,
        course: { $in: [...mandatoryById.keys()] },
        eligibleGroups: { $elemMatch: { major: student.studentProfile.major } },
      })
        .select('course')
        .lean()
    ).map((offering) => String(offering.course)),
  );
  for (const id of courseIds) {
    if (!offeredIds.has(String(id))) {
      throw new AppError(
        409,
        `${mandatoryById.get(String(id)).code} has no published offering for this student this term`,
      );
    }
  }

  const selected = new Map(slotCourses.map((course) => [String(course._id), course]));
  for (const id of courseIds) {
    if (!selected.has(String(id))) selected.set(String(id), mandatoryById.get(String(id)));
  }

  const hasOtherCourses = [...selected.keys()].some((id) => !mandatoryById.has(id));
  const missing = [...offeredIds]
    .filter((id) => !selected.has(id))
    .map((id) => mandatoryById.get(id).code)
    .sort();
  if (hasOtherCourses && missing.length) {
    throw new AppError(
      409,
      `Select the mandatory courses first (${missing.join(', ')}). Other courses can be added after them`,
    );
  }

  return { courses: [...selected.values()], mandatoryIds: new Set(mandatoryById.keys()) };
}

/**
 * REQ-73: extra credit hours that are active for this student this term. Extra hours count only
 * once a Coordinator-approved request is paid or has an outstanding confirmed deferral
 * (REQ-87, REQ-91, REQ-92). Pending, failed, cancelled and unactivated records grant nothing.
 */
export async function activeExtraHours(studentId, termId, session = null) {
  // REQ-91: only committed activations contribute; failed/captured-only attempts grant nothing.
  const paymentsQuery = Payment.find({ student: studentId, term: termId, status: 'PAID' })
    .select('activatedHours')
    .session(session)
    .lean();
  // REQ-92: a committed outstanding deferral grants hours immediately, without a payment.
  const chargesQuery = DeferredCharge.find({
    student: studentId,
    term: termId,
    status: 'OUTSTANDING',
  })
    .select('activatedHours')
    .session(session)
    .lean();
  const [payments, charges] = session
    ? [await paymentsQuery, await chargesQuery]
    : await Promise.all([paymentsQuery, chargesQuery]);
  return [...payments, ...charges].reduce((sum, record) => sum + record.activatedHours, 0);
}

/** REQ-59/73: the selected, allowed, extra and remaining credit hours of a draft. */
export function creditHourSummary(student, courses, extra = 0) {
  // REQ-59: probation follows the GPA (3.70 or above)
  const isOnProbation = isStudentOnProbation(student.studentProfile);
  const allowed = creditHourAllowance(student.studentProfile.currentSemester, isOnProbation);
  const selected = courses.reduce((total, course) => total + (course?.creditHours ?? 0), 0);
  return {
    selected,
    allowed,
    extra,
    // null before semester 3, which has no allowance (REQ-59)
    remaining: allowed === null ? null : allowed + extra - selected,
    isOnProbation,
  };
}

// REQ-59/63/73: mandatory courses use the limit (allowance + active extra hours) first, so the
// message says which rule was hit. Returns the credit-hour summary of the saved draft.
export function validateCreditHours(student, courses, mandatoryIds = new Set(), extra = 0) {
  const summary = creditHourSummary(student, courses, extra);
  const totalCreditHours = summary.selected;
  const allowance = summary.allowed === null ? null : summary.allowed + extra;

  if (allowance === null) {
    throw new AppError(
      409,
      "Advising schedules start from semester 3, which has the first credit-hour allowance. Check this student's current semester",
    );
  }

  if (totalCreditHours > allowance) {
    const mandatoryHours = courses
      .filter((course) => mandatoryIds.has(String(course._id)))
      .reduce((total, course) => total + (course.creditHours ?? 0), 0);
    if (mandatoryHours > allowance) {
      throw new AppError(
        409,
        `The selected mandatory courses total ${mandatoryHours} credit hours, more than the allowed ${allowance}. Request a mandatory-course removal or approved extra hours`,
      );
    }
    if (mandatoryHours >= allowance) {
      throw new AppError(
        409,
        `Mandatory courses use all ${allowance} allowed credit hours. Other courses need approved extra hours`,
      );
    }
    throw new AppError(
      409,
      `The selected courses total ${totalCreditHours} credit hours, exceeding the allowed ${allowance} credit hours`,
    );
  }

  return summary;
}

// REQ-60: "up to four courses with the project: at most two core courses and two humanities"
export const BACHELOR_COMPANION_LIMITS = Object.freeze({ total: 4, core: 2, humanities: 2 });

/**
 * REQ-60: with the bachelor project the draft may hold at most four courses, at most two of them
 * humanities (German, Seminar, Introduction to Management, Project Management: catalogue type
 * Humanities) and at most two others. Electives are not humanities, so they count with the core
 * courses. These courses are extra hours (REQ-83–92), which that flow approves and charges.
 */
export function validateBachelorCompanions(courses) {
  const { total, core, humanities } = BACHELOR_COMPANION_LIMITS;
  const humanitiesCourses = courses.filter((course) => course.type === COURSE_TYPES.HUMA);
  const coreCourses = courses.filter((course) => course.type !== COURSE_TYPES.HUMA);
  const codes = (list) => list.map((course) => course.code).join(', ');
  if (courses.length > total) {
    throw new AppError(
      409,
      `With the bachelor project a student takes at most ${total} courses; this draft has ${courses.length}. Remove some first`,
    );
  }
  if (coreCourses.length > core) {
    throw new AppError(
      409,
      `With the bachelor project at most ${core} core or elective courses combined are allowed (${codes(coreCourses)})`,
    );
  }
  if (humanitiesCourses.length > humanities) {
    throw new AppError(
      409,
      `With the bachelor project at most ${humanities} humanities courses are allowed (${codes(humanitiesCourses)})`,
    );
  }
}

function serializeSchedule(schedule) {
  if (!schedule) return null;

  return {
    _id: schedule._id,
    student: schedule.student,
    term: schedule.term,
    source: schedule.source,
    template: schedule.template,
    items: schedule.items,
    version: schedule.version,
    processedAt: schedule.processedAt,
    bachelorProject: schedule.bachelorProject ?? null, // REQ-60
    createdAt: schedule.createdAt,
    updatedAt: schedule.updatedAt,
  };
}

// REQ-58
export async function getAdvisingScheduleOptions(studentId, viewer, { metadataOnly = false } = {}) {
  assertStaffViewer(viewer);

  const [student, term] = await Promise.all([
    getAdvisingStudent(studentId),
    getCurrentTerm(null, viewer.scheduleTerm),
  ]);

  const mandatory = await mandatoryCourseResults(student._id);
  const retakeIds = mandatory.map((result) => result.course._id);
  const offerings =
    metadataOnly && !retakeIds.length
      ? []
      : await CourseOffering.find({
          term: term._id,
          isPublished: true,
          $or: (metadataOnly
            ? []
            : [
                {
                  eligibleGroups: {
                    $elemMatch: {
                      major: student.studentProfile.major,
                      semester: student.studentProfile.currentSemester,
                    },
                  },
                },
              ]
          ).concat([
            // REQ-61: a retake may come from another semester, never from another major
            {
              course: { $in: retakeIds },
              eligibleGroups: { $elemMatch: { major: student.studentProfile.major } },
            },
          ]),
        })
          .select('_id course')
          .lean();

  const offeringIds = offerings.map((offering) => offering._id);

  const slots = metadataOnly
    ? []
    : await Slot.find({
        offering: { $in: offeringIds },
        term: term._id,
      })
        .populate(
          'course',
          'code name type creditHours lectureHours tutorialHours labHours prerequisites',
        )
        .populate('offering', 'course term eligibleGroups isPublished')
        .sort({
          'course.code': 1,
          type: 1,
          groupNumber: 1,
        })
        .lean();

  // REQ-58/61: listed on the draft page so the advisor sees what must be included, and whether
  // it can be (a course without published groups this term can't be added yet)
  const offeredIds = metadataOnly
    ? offeringIds.length
      ? await Slot.distinct('course', { offering: { $in: offeringIds }, term: term._id })
      : []
    : slots.map((slot) => slot.course?._id);
  const offeredCourseIds = new Set(offeredIds.map(String));
  const mandatoryCourses = mandatory.map((result) => ({
    course: result.course,
    status: result.status,
    grade: result.grade,
    academicYear: result.academicYear,
    period: result.period,
    offered: offeredCourseIds.has(String(result.course._id)),
  }));

  return {
    student,
    term,
    slots,
    mandatoryCourses,
    // REQ-59: the credit-hour limit the draft must stay within (null before semester 3)
    creditHourAllowance: creditHourAllowance(
      student.studentProfile.currentSemester,
      isStudentOnProbation(student.studentProfile), // REQ-59
    ),
  };
}

// REQ-58
export async function getAdvisingSchedule(studentId, viewer) {
  assertStaffViewer(viewer);

  // Independent lookups run together: this answer is behind every page load and every save of
  // the schedule builder, so it should cost as few trips to the database as possible
  const [student, term] = await Promise.all([
    getAdvisingStudent(studentId),
    getCurrentTerm(null, viewer.scheduleTerm),
  ]);

  const scheduleQuery = StudentSchedule.findOne({
    student: student._id,
    term: term._id,
  })
    .populate(
      'items.course',
      'code name type creditHours lectureHours tutorialHours labHours prerequisites',
    )
    .populate({
      path: 'items.slots',
      populate: {
        path: 'course',
        select: 'code name creditHours',
      },
    })
    .lean();
  const [schedule, preference, extraHours] = await Promise.all([
    scheduleQuery,
    getPreferences(student._id, term._id),
    activeExtraHours(student._id, term._id),
  ]);

  if (schedule && schedule.source !== SCHEDULE_SOURCES.ADVISING) {
    throw new AppError(409, 'The existing schedule is not an advising schedule');
  }

  // REQ-73: every course in the draft counts, including mandatory ones without groups yet
  const creditHours = creditHourSummary(
    student,
    (schedule?.items ?? []).map((item) => item.course),
    extraHours,
  );

  return {
    student,
    term,
    schedule: serializeSchedule(schedule),
    preference,
    lock: editLock(student, term, schedule),
    creditHours,
  };
}

// REQ-62: an empty open draft for the current term. The advisor then fills it step by step
// (mandatory courses first, REQ-63); preferences are shown alongside but never required.
export async function createAdvisingDraft(studentId, viewer) {
  assertStaffViewer(viewer);

  await withScheduleCoverageWrite(
    studentId,
    viewer,
    'EDIT_PREPARATION',
    async (session, { term, schedule }) => {
      const student = await getAdvisingStudent(studentId, session);

      if (!student.isActive) {
        throw new AppError(409, 'Activate this student before creating a draft schedule');
      }

      if (schedule) {
        throw new AppError(
          409,
          'This student already has a schedule for this term. Open it to continue editing',
        );
      }

      const lock = editLock(student, term, null);
      if (lock) throw new AppError(409, lock);

      try {
        await StudentSchedule.create(
          [
            {
              student: student._id,
              term: term._id,
              source: SCHEDULE_SOURCES.ADVISING,
              template: null,
              items: [],
              version: 1,
              processedAt: null,
            },
          ],
          { session },
        );
      } catch (error) {
        // Two staff members pressed "Create draft" at the same moment: the unique index keeps one
        if (error?.code === 11000) {
          throw new AppError(409, 'A draft was just created for this student. Reload to open it');
        }
        throw error;
      }

      // REQ-6: Not Started -> Draft (the workflow service is the only writer of the status)
      await markAdvisingDraftSaved(student._id, session);
    },
  );
  return getAdvisingSchedule(studentId, viewer);
}

// REQ-58, REQ-74: saves the draft as it is, even unfinished, so the advisor can continue later.
// Anything *wrong* is still refused (clashes, full groups, prerequisites, credit hours, offerings);
// anything *missing* (mandatory courses, a course's other components) is reported by the
// validation and review steps (REQ-79/80) instead of blocking the save.
export async function saveAdvisingSchedule(studentId, viewer, input) {
  assertStaffViewer(viewer);

  try {
    return await withScheduleCoverageWrite(studentId, viewer, 'EDIT_PREPARATION', saveDraft);
  } catch (error) {
    // The allocation transaction has already aborted, including any seats it briefly held.
    if (error instanceof EnrollmentCapacityError && error.demandContext) {
      await observeCapacityFailure({ ...error.demandContext, slots: error.slots });
    }
    throw error;
  }

  async function saveDraft(session, { term, schedule: existingSchedule }) {
    const student = await getAdvisingStudent(studentId, session);
    if (
      viewer.scheduleGrantId &&
      input.bachelorProject !== undefined &&
      (input.bachelorProject?.season ?? null) !==
        (existingSchedule?.bachelorProject?.season ?? null)
    ) {
      throw new AppError(
        403,
        'Bachelor Project changes are outside temporary schedule coverage.',
      );
    }

    // REQ-62/74: saving continues an open draft; creating one is its own step
    if (!existingSchedule) {
      throw new AppError(409, 'Create the draft schedule first, then save your changes to it');
    }

    if (existingSchedule.source !== SCHEDULE_SOURCES.ADVISING) {
      throw new AppError(409, 'The existing schedule is not an advising schedule');
    }

    if (existingSchedule?.processedAt) {
      throw new AppError(
        409,
        'This advising schedule has already been processed and cannot be edited',
      );
    }

    const lock = editLock(student, term, existingSchedule);
    if (lock) throw new AppError(409, lock);

    if (input.version !== existingSchedule.version) {
      throw new AppError(
        409,
        'The advising schedule was updated by someone else. Reload it before saving again',
      );
    }

    const slots = await getSelectedSlots(input.slotIds, term._id);

    const heldSlotIds = new Set(
      (existingSchedule?.items ?? []).flatMap((item) => item.slots.map(String)),
    );
    const fullSlots = slots.filter(
      (slot) => !heldSlotIds.has(String(slot._id)) && slot.assignedCount >= slot.capacity,
    );
    const firstFull = fullSlots[0];
    const capacityError = firstFull && capacityFailure(firstFull, fullSlots);

    function capacityFailure(slot, failedSlots) {
      return new EnrollmentCapacityError(
        `${slot.course.code} ${slot.type.toLowerCase()} group ${slot.groupNumber} is full`,
        failedSlots,
      );
    }

    const demandContext = {
      heldSlotIds,
      student: student._id,
      term: term._id,
      source: SCHEDULE_SOURCES.ADVISING,
      version: existingSchedule.version,
    };

    try {
      // REQ-74: complete: false, a course may hold only some of its lecture/tutorial/lab groups
      validateScheduleSlots(slots, { term: term._id, complete: false });
      validateAdvisingEligibility(student, slots, await mandatoryCourseIds(student._id));

      const slotCourses = [
        ...new Map(slots.map((slot) => [String(slot.course._id), slot.course])).values(),
      ];

      // REQ-63: ticked mandatory courses stay in the draft even before their groups are picked
      const { courses: selectedCourses, mandatoryIds } = await resolveMandatorySelection(
        student,
        term._id,
        slotCourses,
        [...new Set((input.courseIds ?? []).map(String))],
      );

      // A save never removes a course already in the draft; removing has its own rules.
      // REQ-63/61/64: a mandatory course leaves only through an approved removal request.
      // REQ-74/72: an other course waiting for its groups stays (Remove course is REQ-72's action),
      // so "Save draft" can't silently delete courses that have no group yet.
      const selectedIds = new Set(selectedCourses.map((course) => String(course._id)));
      const keptIds = [];
      for (const item of existingSchedule.items ?? []) {
        const courseId = String(item.course?._id ?? item.course);
        if (selectedIds.has(courseId)) continue;
        if (mandatoryIds.has(courseId)) {
          const mandatory = await Course.findById(courseId).select('code').lean();
          throw new AppError(
            409,
            `${mandatory?.code ?? 'This course'} is a mandatory course. It can only be removed through an approved mandatory-course removal request`,
          );
        }
        keptIds.push(courseId);
      }
      if (keptIds.length) {
        const kept = await Course.find({ _id: { $in: keptIds } })
          .select('code name type creditHours prerequisites')
          .lean();
        selectedCourses.push(...kept);
      }

      await validatePrerequisites(student._id, selectedCourses);

      // REQ-60: undefined keeps the saved choice, null removes the project, { season } adds or
      // changes it. Eligibility is re-checked on the server whenever it is added or changed.
      const savedProject = existingSchedule.bachelorProject ?? null;
      let bachelorProject = savedProject
        ? {
            season: savedProject.season,
            addedBy: savedProject.addedBy,
            addedAt: savedProject.addedAt,
          }
        : null;
      if (input.bachelorProject === null) bachelorProject = null;
      else if (input.bachelorProject && input.bachelorProject.season !== savedProject?.season) {
        const eligibility = await getBachelorEligibility(student);
        if (!eligibility.isEligible) {
          throw new AppError(
            409,
            `This student is not eligible for the bachelor project. ${eligibility.explanation}`,
          );
        }
        bachelorProject = {
          season: input.bachelorProject.season,
          addedBy: viewer._id,
          addedAt: new Date(),
        };
      }
      if (bachelorProject) validateBachelorCompanions(selectedCourses);

      const creditHours = validateCreditHours(
        student,
        selectedCourses,
        mandatoryIds,
        await activeExtraHours(student._id, term._id, session),
      );

      if (capacityError) throw Object.assign(capacityError, { demandContext });

      const items = scheduleItems(slots);
      for (const course of selectedCourses) {
        if (!items.some((item) => String(item.course) === String(course._id)))
          items.push({ course: course._id, slots: [] });
      }

      // REQ-22/26: a draft holds its seats, like the seeded drafts and template assignments do.
      // Seats move with the draft in one transaction, so counts never drift.
      const newSlotIds = new Set(slots.map((slot) => String(slot._id)));
      const added = slots.filter((slot) => !heldSlotIds.has(String(slot._id)));
      const removed = [...heldSlotIds].filter((id) => !newSlotIds.has(id));

      const schedule = await (async () => {
        for (const slot of added) {
          const taken = await Slot.findOneAndUpdate(
            { _id: slot._id, $expr: { $lt: ['$assignedCount', '$capacity'] } },
            { $inc: { assignedCount: 1 } },
            { session },
          );
          if (!taken) {
            throw Object.assign(capacityFailure(slot, [slot]), { demandContext });
          }
        }
        if (removed.length) {
          await Slot.updateMany(
            { _id: { $in: removed }, assignedCount: { $gt: 0 } },
            { $inc: { assignedCount: -1 } },
            { session },
          );
        }

        const updated = await StudentSchedule.findOneAndUpdate(
          {
            _id: existingSchedule._id,
            version: existingSchedule.version,
            processedAt: null,
          },
          {
            $set: {
              items,
              bachelorProject,
              source: SCHEDULE_SOURCES.ADVISING,
              template: null,
              processedAt: null,
            },
            $inc: {
              version: 1,
            },
          },
          {
            returnDocument: 'after',
            runValidators: true,
            session,
          },
        );

        if (!updated) {
          throw new AppError(
            409,
            'The advising schedule was updated by someone else. Reload it before saving again',
          );
        }
        return updated;
      })();

      await markAdvisingDraftSaved(student._id, session);

      const preference = await getPreferences(student._id, term._id);

      return {
        student,
        term,
        schedule: serializeSchedule(schedule),
        preference,
        totalCreditHours: creditHours.selected,
        creditHours,
      };
    } catch (error) {
      // Keep the original capacity-first response without observing invalid drafts.
      if (error.hasErrorLabel?.('TransientTransactionError')) throw error;
      throw capacityError || error;
    }
  }
}
const meetingsOverlap = (a, b) =>
  a.some((m) =>
    b.some((n) => m.day === n.day && m.startTime < n.endTime && n.startTime < m.endTime),
  );

/**
 * Demo/seed helper: a complete draft that passes every save rule above — mandatory courses first
 * (REQ-61), then the student's semester courses while prerequisites, clashes, free seats and the
 * credit-hour limit allow (REQ-58/59). Returns the selected slot documents; throws an AppError if
 * no valid draft exists (e.g. a mandatory course that clashes with every group of another).
 */
export async function proposeAdvisingSlots(studentId) {
  const student = await getAdvisingStudent(studentId);
  const term = await getCurrentTerm();
  const { slots: options } = await getAdvisingScheduleOptions(studentId, {
    role: ROLES.COORDINATOR,
  });
  const mandatory = await mandatoryCourseIds(student._id);
  const passed = new Set(
    (
      await CourseResult.find({ student: student._id, status: RESULT_STATUSES.PASSED })
        .populate('course', 'code')
        .select('course')
        .lean()
    )
      .map((result) => result.course?.code)
      .filter(Boolean),
  );
  const allowance = creditHourAllowance(
    student.studentProfile.currentSemester,
    isStudentOnProbation(student.studentProfile), // REQ-59
  );

  const byCourse = new Map();
  for (const slot of options) {
    const key = String(slot.course._id);
    if (!byCourse.has(key)) byCourse.set(key, { course: slot.course, slots: [] });
    byCourse.get(key).slots.push(slot);
  }
  const ordered = [...byCourse.values()].sort(
    (a, b) =>
      Number(mandatory.has(String(b.course._id))) - Number(mandatory.has(String(a.course._id))) ||
      a.course.code.localeCompare(b.course.code),
  );

  const chosen = [];
  let hours = 0;
  for (const { course, slots } of ordered) {
    if ((course.prerequisites ?? []).some((code) => !passed.has(code))) continue;
    if (allowance !== null && hours + (course.creditHours ?? 0) > allowance) continue;
    const picks = [];
    for (const type of [...new Set(slots.map((slot) => slot.type))]) {
      const pick = slots
        .filter((slot) => slot.type === type && slot.assignedCount < slot.capacity)
        .sort((a, b) => a.groupNumber - b.groupNumber)
        .find(
          (slot) =>
            !meetingsOverlap(
              slot.meetings,
              [...chosen, ...picks].flatMap((other) => other.meetings),
            ),
        );
      if (!pick) {
        picks.length = 0;
        break;
      }
      picks.push(pick);
    }
    if (!picks.length) continue;
    chosen.push(...picks);
    hours += course.creditHours ?? 0;
  }

  // Same checks as saving, so a proposal is always savable
  const slots = await getSelectedSlots(
    chosen.map((slot) => slot._id),
    term._id,
  );
  validateCapacity(slots);
  validateScheduleSlots(slots, { term: term._id, complete: true });
  validateAdvisingEligibility(student, slots, mandatory);
  const courses = [
    ...new Map(slots.map((slot) => [String(slot.course._id), slot.course])).values(),
  ];
  await validatePrerequisites(student._id, courses);
  await validateMandatoryCourses(student._id, courses, term._id);
  validateCreditHours(student, courses);
  return slots;
}
