// Owner: Person 1. Staff accounts required by the "Evaluation DB" tab + a few demo students
// so every role can log in from day 1. Person 3 adds the full student list in their own seeder.
// All emails end in ".demo@…" on purpose so real GUC inboxes are never emailed by accident.
import bcrypt from 'bcryptjs';
import { User } from '../../models/User.js';
import {
  ACADEMIC_STANDING,
  ADVISING_REASONS,
  MAJORS,
  NORMAL_WORKFLOW_STATUSES,
  ROLES,
  STUDENT_TYPES,
} from '../../constants/enums.js';

const staff = [
  { fullName: 'Nadia El-Sayed', email: 'admin.demo@guc.edu.eg', role: ROLES.ADMIN },
  { fullName: 'Karim Mansour', email: 'coordinator.demo@guc.edu.eg', role: ROLES.COORDINATOR },
  ...[
    ['Mona Hassan', true],
    ['Omar Fathy', true],
    ['Salma Adel', true],
    ['Youssef Ibrahim', false],
    ['Hana Mostafa', false],
  ].map(([fullName, isInAdvisingSystem], i) => ({
    fullName,
    email: `advisor${i + 1}.demo@guc.edu.eg`,
    role: ROLES.ADVISOR,
    advisorProfile: {
      isInAdvisingSystem,
      addedAt: isInAdvisingSystem ? new Date('2026-09-01') : null,
    },
  })),
];

const demoStudents = (advisors) => [
  {
    fullName: 'Ali Hamdy',
    email: 'normal.student.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '58-1001',
      studentType: STUDENT_TYPES.NORMAL,
      major: MAJORS.CS,
      currentSemester: 5,
      gpa: 1.9,
      completedHours: 118,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      workflowStatus: NORMAL_WORKFLOW_STATUSES.NOT_STARTED,
    },
  },
  {
    fullName: 'Farida Samir',
    email: 'advising.student.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '55-2001',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.DMET,
      currentSemester: 7,
      gpa: 3.82,
      completedHours: 142,
      academicStanding: ACADEMIC_STANDING.PROBATION,
      consecutiveProbationSemesters: 1,
      advisingReason: ADVISING_REASONS.PROBATION,
      assignedAdvisor: advisors[0]._id,
    },
  },
  {
    // Req 1/10 test case: a deactivated account must not be able to log in
    fullName: 'Tarek Nabil',
    email: 'inactive.student.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    isActive: false,
    studentProfile: {
      studentId: '56-3001',
      studentType: STUDENT_TYPES.NORMAL,
      major: MAJORS.CS,
      currentSemester: 3,
      gpa: 2.4,
      completedHours: 60,
    },
  },
];

export const usersSeeder = {
  name: 'Users',
  async run(context) {
    // Hash once and reuse: all seeded accounts share SEED_PASSWORD
    const passwordHash = await bcrypt.hash(context.password, 10);
    const withPassword = (list) => list.map((user) => ({ ...user, passwordHash }));

    const staffDocs = await User.create(withPassword(staff));
    const advisors = staffDocs.filter((u) => u.role === ROLES.ADVISOR);
    const studentDocs = await User.create(withPassword(demoStudents(advisors)));

    context.users = {
      admin: staffDocs.find((u) => u.role === ROLES.ADMIN),
      coordinator: staffDocs.find((u) => u.role === ROLES.COORDINATOR),
      advisors,
      demoStudents: studentDocs,
    };

    return `${staffDocs.length} staff, ${studentDocs.length} demo students`;
  },
};
