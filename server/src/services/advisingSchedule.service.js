// REQ-58
import { AcademicTerm } from '../models/AcademicTerm.js';
import { User } from '../models/User.js';
import { CourseResult } from '../models/CourseResult.js';
import { SchedulingPreference } from '../models/SchedulingPreference.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import {
  ACADEMIC_STANDING,
  RESULT_STATUSES,
  ROLES,
  SCHEDULE_SOURCES,
  STUDENT_TYPES,
} from '../constants/enums.js';
import { creditHourAllowance } from '../constants/rules.js';
import { AppError } from '../utils/AppError.js';
import { scheduleItems, validateScheduleSlots } from './scheduleValidation.js';
import { mandatoryCandidates } from './transcript.service.js';
import { markAdvisingDraftSaved } from './workflow.service.js';
import { CourseOffering } from '../models/CourseOffering.js';

function assertStaffViewer(viewer) {
  if (![ROLES.ADVISOR, ROLES.COORDINATOR].includes(viewer.role)) {
    throw new AppError(
      403,
      'Only Advisors and Coordinators can manage advising schedules',
    );
  }
}

async function getCurrentTerm() {
  const term = await AcademicTerm.findOne({ isCurrent: true }).select(
    'season academicYear teachingStartDate teachingEndDate advisingDeadline',
  );

  if (!term) {
    throw new AppError(409, 'There is no current academic term');
  }

  return term;
}

async function getAdvisingStudent(studentId) {
  const student = await User.findOne({
    _id: studentId,
    role: ROLES.STUDENT,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
  }).select(
    'fullName email studentProfile.studentId studentProfile.studentType studentProfile.major studentProfile.currentSemester studentProfile.academicStanding studentProfile.workflowStatus',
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
      'code name creditHours lectureHours tutorialHours labHours prerequisites',
    )
    .populate(
      'offering',
      'course term eligibleGroups isPublished',
    );

  if (slots.length !== uniqueSlotIds.length) {
    throw new AppError(
      409,
      'One or more selected schedule slots could not be found',
    );
  }

  const slotById = new Map(
    slots.map((slot) => [String(slot._id), slot]),
  );

  return uniqueSlotIds.map((id) => slotById.get(id));
}

function validateCapacity(slots) {
  for (const slot of slots) {
    if (slot.assignedCount >= slot.capacity) {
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

  const passedCodes = new Set(
    results
      .map((result) => result.course?.code)
      .filter(Boolean),
  );

  for (const course of courses) {
    for (const prerequisite of course.prerequisites ?? []) {
      if (!passedCodes.has(prerequisite)) {
        throw new AppError(
          409,
          `${course.code} requires prerequisite ${prerequisite}`,
        );
      }
    }
  }
}

async function mandatoryCourseIds(studentId) {
  const results = await CourseResult.find({ student: studentId })
    .select('course status academicYear period')
    .lean();
  const candidates = mandatoryCandidates(
    results.map((result) => ({ ...result, course: { _id: result.course } })),
  );
  return new Set(candidates.map((result) => String(result.course._id)));
}

// REQ-61: the failed/unattended courses the draft must include, with the course details the
// advisor needs to find them (the latest attempt of each course not passed since).
async function mandatoryCourseResults(studentId) {
  const results = await CourseResult.find({ student: studentId })
    .populate('course', 'code name creditHours')
    .select('course status academicYear period grade')
    .lean();
  return mandatoryCandidates(results);
}

// An advising schedule holds the student's semester courses plus failed/unattended courses
// from earlier semesters (REQ-61), so eligibility is checked here instead of per semester.
function validateAdvisingEligibility(student, slots, retakeIds) {
  const { major, currentSemester } = student.studentProfile;
  for (const slot of slots) {
    const eligible = slot.offering.eligibleGroups.some(
      (group) => group.major === major && group.semester === currentSemester,
    );
    if (!eligible && !retakeIds.has(String(slot.course._id)))
      throw new AppError(
        409,
        `${slot.course.code} is not offered for this student's major and semester`,
      );
  }
}

async function validateMandatoryCourses(studentId, selectedCourses) {
  // REQ-61: same rule as the transcript (not once passed later, one entry per course)
  const unsuccessfulResults = mandatoryCandidates(
    await CourseResult.find({ student: studentId })
      .populate('course', 'code')
      .select('course status academicYear period')
      .lean(),
  );

  const selectedCourseIds = new Set(
    selectedCourses.map((course) => String(course._id)),
  );

  const missingMandatory = unsuccessfulResults.find(
    (result) =>
      result.course &&
      !selectedCourseIds.has(String(result.course._id)),
  );

  if (missingMandatory) {
    throw new AppError(
      409,
      `${missingMandatory.course?.code ?? 'A failed or unattended course'} must be included in the advising schedule`,
    );
  }
}

function validateCreditHours(student, courses) {
  const totalCreditHours = courses.reduce(
    (total, course) => total + (course.creditHours ?? 0),
    0,
  );

  const isOnProbation =
    student.studentProfile.academicStanding ===
    ACADEMIC_STANDING.PROBATION;

  const allowance = creditHourAllowance(
    student.studentProfile.currentSemester,
    isOnProbation,
  );

  if (allowance === null) {
    throw new AppError(
      409,
      "Advising schedules start from semester 3, which has the first credit-hour allowance. Check this student's current semester",
    );
  }

  if (totalCreditHours > allowance) {
    throw new AppError(
      409,
      `The selected courses total ${totalCreditHours} credit hours, exceeding the allowed ${allowance} credit hours`,
    );
  }

  return totalCreditHours;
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
    createdAt: schedule.createdAt,
    updatedAt: schedule.updatedAt,
  };
}

// REQ-58
export async function getAdvisingScheduleOptions(studentId, viewer) {
  assertStaffViewer(viewer);

  const student = await getAdvisingStudent(studentId);
  const term = await getCurrentTerm();

  const mandatory = await mandatoryCourseResults(student._id);
  const retakeIds = mandatory.map((result) => result.course._id);
  const offerings = await CourseOffering.find({
    term: term._id,
    isPublished: true,
    $or: [
      {
        eligibleGroups: {
          $elemMatch: {
            major: student.studentProfile.major,
            semester: student.studentProfile.currentSemester,
          },
        },
      },
      { course: { $in: retakeIds } },
    ],
  })
    .select('_id course')
    .lean();

  const offeringIds = offerings.map((offering) => offering._id);

  const slots = await Slot.find({
    offering: { $in: offeringIds },
    term: term._id,
  })
    .populate(
      'course',
      'code name creditHours lectureHours tutorialHours labHours prerequisites',
    )
    .populate(
      'offering',
      'course term eligibleGroups isPublished',
    )
    .sort({
      'course.code': 1,
      type: 1,
      groupNumber: 1,
    })
    .lean();

  // REQ-58/61: listed on the draft page so the advisor sees what must be included, and whether
  // it can be (a course without published groups this term can't be added yet)
  const offeredCourseIds = new Set(slots.map((slot) => String(slot.course?._id)));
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
  };
}

// REQ-58
export async function getAdvisingSchedule(studentId, viewer) {
  assertStaffViewer(viewer);

  const student = await getAdvisingStudent(studentId);
  const term = await getCurrentTerm();

  const schedule = await StudentSchedule.findOne({
    student: student._id,
    term: term._id,
  })
    .populate(
      'items.course',
      'code name creditHours lectureHours tutorialHours labHours prerequisites',
    )
    .populate({
      path: 'items.slots',
      populate: {
        path: 'course',
        select: 'code name creditHours',
      },
    })
    .lean();

  if (
    schedule &&
    schedule.source !== SCHEDULE_SOURCES.ADVISING
  ) {
    throw new AppError(
      409,
      'The existing schedule is not an advising schedule',
    );
  }

  const preference = await getPreferences(
    student._id,
    term._id,
  );

  return {
    student,
    term,
    schedule: serializeSchedule(schedule),
    preference,
  };
}

// REQ-58
export async function saveAdvisingSchedule(
  studentId,
  viewer,
  input,
) {
  assertStaffViewer(viewer);

  const student = await getAdvisingStudent(studentId);
  const term = await getCurrentTerm();

  const existingSchedule = await StudentSchedule.findOne({
    student: student._id,
    term: term._id,
  });

  if (
    existingSchedule &&
    existingSchedule.source !== SCHEDULE_SOURCES.ADVISING
  ) {
    throw new AppError(
      409,
      'The existing schedule is not an advising schedule',
    );
  }

  if (existingSchedule?.processedAt) {
    throw new AppError(
      409,
      'This advising schedule has already been processed and cannot be edited',
    );
  }

  if (
    existingSchedule &&
    input.version !== existingSchedule.version
  ) {
    throw new AppError(
      409,
      'The advising schedule was updated by someone else. Reload it before saving again',
    );
  }

  const slots = await getSelectedSlots(
  input.slotIds,
  term._id,
);

  validateCapacity(slots);

  validateScheduleSlots(slots, { term: term._id, complete: true });
  validateAdvisingEligibility(student, slots, await mandatoryCourseIds(student._id));

  const selectedCourses = [
    ...new Map(
      slots.map((slot) => [
        String(slot.course._id),
        slot.course,
      ]),
    ).values(),
  ];

  await validatePrerequisites(
    student._id,
    selectedCourses,
  );

  await validateMandatoryCourses(
    student._id,
    selectedCourses,
  );

  const totalCreditHours = validateCreditHours(
    student,
    selectedCourses,
  );

  const items = scheduleItems(slots);

  let schedule;

  if (!existingSchedule) {
    schedule = await StudentSchedule.create({
      student: student._id,
      term: term._id,
      source: SCHEDULE_SOURCES.ADVISING,
      template: null,
      items,
      version: 1,
      processedAt: null,
    });
  } else {
    schedule = await StudentSchedule.findOneAndUpdate(
      {
        _id: existingSchedule._id,
        version: existingSchedule.version,
        processedAt: null,
      },
      {
        $set: {
          items,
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
      },
    );

    if (!schedule) {
      throw new AppError(
        409,
        'The advising schedule was updated by someone else. Reload it before saving again',
      );
    }
  }

  await markAdvisingDraftSaved(student._id);

  const preference = await getPreferences(
    student._id,
    term._id,
  );

  return {
    student,
    term,
    schedule: serializeSchedule(schedule),
    preference,
    totalCreditHours,
  };
}