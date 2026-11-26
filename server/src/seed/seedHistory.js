import { disconnectDB, connectDB } from '../config/db.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { SCHEDULE_ACTIVITY_ACTIONS } from '../constants/scheduleActivity.js';
import { ScheduleActivity, User } from '../models/index.js';

const STAFF_ROLES = [ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN];
const CLEAN_ONLY = process.argv.includes('--clean');

const fixtures = [
  {
    studentEmail: 'mariam.tarek.demo@student.guc.edu.eg',
    staffEmail: 'coordinator.demo@guc.edu.eg',
    action: SCHEDULE_ACTIVITY_ACTIONS.PROCESSED,
    scheduleVersion: 1,
    weeksAgo: 7,
  },
  {
    studentEmail: 'mariam.tarek.demo@student.guc.edu.eg',
    staffEmail: 'admin.demo@guc.edu.eg',
    action: SCHEDULE_ACTIVITY_ACTIONS.REOPENED,
    scheduleVersion: 1,
    weeksAgo: 6,
    reason: 'Demo: the student requested a correction to the selected course groups.',
  },
  {
    studentEmail: 'mariam.tarek.demo@student.guc.edu.eg',
    staffEmail: 'coordinator.demo@guc.edu.eg',
    action: SCHEDULE_ACTIVITY_ACTIONS.PROCESSED,
    scheduleVersion: 2,
    weeksAgo: 5,
  },
  {
    studentEmail: 'yara.essam.demo@student.guc.edu.eg',
    staffEmail: 'coordinator.demo@guc.edu.eg',
    action: SCHEDULE_ACTIVITY_ACTIONS.PROCESSED,
    scheduleVersion: 1,
    weeksAgo: 6,
  },
  {
    studentEmail: 'yara.essam.demo@student.guc.edu.eg',
    staffEmail: 'admin.demo@guc.edu.eg',
    action: SCHEDULE_ACTIVITY_ACTIONS.REOPENED,
    scheduleVersion: 1,
    weeksAgo: 4,
    reason: 'Demo: the schedule was reopened for advisor revisions.',
  },
  {
    studentEmail: 'hadeer.sameh.demo@student.guc.edu.eg',
    staffEmail: 'coordinator.demo@guc.edu.eg',
    action: SCHEDULE_ACTIVITY_ACTIONS.PROCESSED,
    scheduleVersion: 1,
    weeksAgo: 5,
  },
  {
    studentEmail: 'mostafa.adel.demo@student.guc.edu.eg',
    staffEmail: 'admin.demo@guc.edu.eg',
    action: SCHEDULE_ACTIVITY_ACTIONS.REOPENED,
    scheduleVersion: 1,
    weeksAgo: 4,
    reason: 'Demo: an advising detail needed to be updated before processing.',
  },
  {
    studentEmail: 'rana.khalil.demo@student.guc.edu.eg',
    staffEmail: 'coordinator.demo@guc.edu.eg',
    action: SCHEDULE_ACTIVITY_ACTIONS.PROCESSED,
    scheduleVersion: 1,
    weeksAgo: 3,
  },
  {
    studentEmail: 'noha.emad.demo@student.guc.edu.eg',
    staffEmail: 'admin.demo@guc.edu.eg',
    action: SCHEDULE_ACTIVITY_ACTIONS.REOPENED,
    scheduleVersion: 2,
    weeksAgo: 2,
    reason: 'Demo: the schedule was reopened after a review found an issue.',
  },
  {
    studentEmail: 'amr.wael.demo@student.guc.edu.eg',
    staffEmail: 'coordinator.demo@guc.edu.eg',
    action: SCHEDULE_ACTIVITY_ACTIONS.PROCESSED,
    scheduleVersion: 2,
    weeksAgo: 1,
  },
];

function weeksAgo(weeks) {
  const occurredAt = new Date();
  occurredAt.setDate(occurredAt.getDate() - weeks * 7);
  occurredAt.setHours(12, 0, 0, 0);
  return occurredAt;
}

async function findStudent(email) {
  return User.findOne({
    email,
    role: ROLES.STUDENT,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
  })
    .select('_id studentProfile.studentId')
    .lean();
}

async function findStaff(email) {
  return User.findOne({ email, role: { $in: STAFF_ROLES } })
    .select('_id fullName email role')
    .lean();
}

function activityRecord(fixture, student, staff) {
  const occurredAt = weeksAgo(fixture.weeksAgo);
  return {
    student: student._id,
    studentId: student.studentProfile.studentId,
    action: fixture.action,
    scheduleVersion: fixture.scheduleVersion,
    staff: staff._id,
    staffFullName: staff.fullName,
    staffEmail: staff.email,
    staffRole: staff.role,
    occurredAt,
    reason: fixture.action === SCHEDULE_ACTIVITY_ACTIONS.REOPENED ? fixture.reason : null,
    isDemo: true,
    createdAt: occurredAt,
    updatedAt: occurredAt,
  };
}

async function main() {
  await connectDB();

  try {
    if (CLEAN_ONLY) {
      const result = await ScheduleActivity.collection.deleteMany({ isDemo: true });
      console.info(
        `Schedule history demo cleanup: removed ${result.deletedCount} tagged entries; created 0; skipped 0.`,
      );
      return;
    }

    const studentEmails = [...new Set(fixtures.map(({ studentEmail }) => studentEmail))];
    const staffEmails = [...new Set(fixtures.map(({ staffEmail }) => staffEmail))];
    const [students, staffAccounts] = await Promise.all([
      Promise.all(studentEmails.map(async (email) => [email, await findStudent(email)])),
      Promise.all(staffEmails.map(async (email) => [email, await findStaff(email)])),
    ]);
    const studentsByEmail = new Map(students);
    const staffByEmail = new Map(staffAccounts);

    const records = [];
    const skipped = [];
    for (const fixture of fixtures) {
      const student = studentsByEmail.get(fixture.studentEmail);
      const staff = staffByEmail.get(fixture.staffEmail);
      const reasons = [];
      if (!student) reasons.push(`advising student ${fixture.studentEmail} not found`);
      else if (!student.studentProfile?.studentId) reasons.push('student ID is missing');
      if (!staff) reasons.push(`staff account ${fixture.staffEmail} not found`);

      if (reasons.length) {
        skipped.push({ fixture, reason: reasons.join('; ') });
        continue;
      }
      if (
        fixture.action === SCHEDULE_ACTIVITY_ACTIONS.REOPENED &&
        !fixture.reason?.trim()
      ) {
        skipped.push({ fixture, reason: 'reopened entry has no reason' });
        continue;
      }
      records.push(activityRecord(fixture, student, staff));
    }

    const cleanup = await ScheduleActivity.collection.deleteMany({ isDemo: true });
    const inserted = records.length
      ? await ScheduleActivity.collection.insertMany(records, { ordered: true })
      : { insertedCount: 0 };

    for (const entry of skipped) {
      console.warn(
        `Skipped ${entry.fixture.action} entry for ${entry.fixture.studentEmail}: ${entry.reason}.`,
      );
    }
    console.info(
      `Schedule history demo seed: created ${inserted.insertedCount} entries; ` +
        `skipped ${skipped.length}; removed ${cleanup.deletedCount} previous tagged entries.`,
    );
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error('Schedule history demo seed failed:', error);
  process.exitCode = 1;
});
