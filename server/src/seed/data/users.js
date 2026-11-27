// Owner: Person 1. Staff accounts required by the "Evaluation DB" tab + a few demo students
// so every role can log in from day 1. Person 3 adds the full student list in their own seeder.
// All emails end in ".demo@…" on purpose so real GUC inboxes are never emailed by accident
// (the one exception, Adam Elebiary's, is marked below).
import bcrypt from 'bcryptjs';
import { User } from '../../models/User.js';
import {
  ACADEMIC_STANDING,
  ADVISING_REASONS,
  ADVISING_WORKFLOW_STATUSES,
  MAJORS,
  NORMAL_WORKFLOW_STATUSES,
  ROLES,
  STUDENT_TYPES,
} from '../../constants/enums.js';
import { daysAgo, HISTORY } from './calendar.js';

export const EXTRA_HOURS_GRADUATION_STUDENT_ID = '55-2013';
export const FULL_MANDATORY_ALLOWANCE_STUDENT_ID = '55-2014';
export const PROBATION_THRESHOLD_STUDENT_ID = '55-2015';
export const BACHELOR_HUMANITIES_STUDENT_ID = '55-2016';

// REQ-60: one mandatory humanities retake and two available humanities courses.
export const bachelorHumanitiesStudent = (advisorId) => ({
  fullName: 'Ibrahim Ramy',
  email: 'ibrahim.ramy.demo@student.guc.edu.eg',
  role: ROLES.STUDENT,
  studentProfile: {
    studentId: BACHELOR_HUMANITIES_STUDENT_ID,
    studentType: STUDENT_TYPES.ADVISING,
    major: MAJORS.CS,
    currentSemester: 10,
    academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
    advisingReason: ADVISING_REASONS.TRANSFER,
    assignedAdvisor: advisorId,
    workflowStatus: ADVISING_WORKFLOW_STATUSES.NOT_STARTED,
  },
});

// REQ-59: exactly 3.70 GPA in semester 5 gives a rounded allowance of 23 hours.
export const probationThresholdStudent = (advisorId) => ({
  fullName: 'Yassin Nassar',
  email: 'yassin.nassar.demo@student.guc.edu.eg',
  role: ROLES.STUDENT,
  studentProfile: {
    studentId: PROBATION_THRESHOLD_STUDENT_ID,
    studentType: STUDENT_TYPES.ADVISING,
    major: MAJORS.CS,
    currentSemester: 5,
    academicStanding: ACADEMIC_STANDING.PROBATION,
    advisingReason: ADVISING_REASONS.PROBATION,
    assignedAdvisor: advisorId,
    workflowStatus: ADVISING_WORKFLOW_STATUSES.NOT_STARTED,
  },
});

export const fullMandatoryAllowanceStudent = (advisorId) => ({
  // REQ-63: an empty draft whose mandatory courses use the entire semester 6 allowance.
  fullName: 'Lavie Mohamed',
  email: 'lavie.mohamed.demo@student.guc.edu.eg',
  role: ROLES.STUDENT,
  studentProfile: {
    studentId: FULL_MANDATORY_ALLOWANCE_STUDENT_ID,
    studentType: STUDENT_TYPES.ADVISING,
    major: MAJORS.CS,
    currentSemester: 6,
    academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
    advisingReason: ADVISING_REASONS.MORE_THAN_TWO_FAILED,
    assignedAdvisor: advisorId,
    workflowStatus: ADVISING_WORKFLOW_STATUSES.NOT_STARTED,
  },
});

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
      addedAt: isInAdvisingSystem ? daysAgo(HISTORY.advisorsBack, '10:00') : null,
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
  {
    fullName: 'Nourhan Khaled',
    email: 'nourhan.khaled.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '58-1002',
      studentType: STUDENT_TYPES.NORMAL,
      major: MAJORS.DMET,
      currentSemester: 1,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      workflowStatus: NORMAL_WORKFLOW_STATUSES.SCHEDULE_ASSIGNED,
      blockingStep: 'Schedule confirmation',
    },
  },
  {
    fullName: 'Yassin Adel',
    email: 'yassin.adel.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '58-1003',
      studentType: STUDENT_TYPES.NORMAL,
      major: MAJORS.CS,
      currentSemester: 2,
      academicStanding: ACADEMIC_STANDING.PROBATION,
      workflowStatus: NORMAL_WORKFLOW_STATUSES.SWAP_REQUEST_OPEN,
      blockingStep: 'Swap review',
    },
  },
  {
    fullName: 'Mariam Nasser',
    email: 'mariam.nasser.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    isActive: false,
    studentProfile: {
      studentId: '58-1004',
      studentType: STUDENT_TYPES.NORMAL,
      major: MAJORS.DMET,
      currentSemester: 4,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      workflowStatus: NORMAL_WORKFLOW_STATUSES.NOT_STARTED,
    },
  },
  {
    fullName: 'Omar Sherif',
    email: 'omar.sherif.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '58-1005',
      studentType: STUDENT_TYPES.NORMAL,
      major: MAJORS.CS,
      currentSemester: 6,
      academicStanding: ACADEMIC_STANDING.PROBATION,
      workflowStatus: NORMAL_WORKFLOW_STATUSES.SWAP_WITHDRAWN,
    },
  },
  {
    fullName: 'Laila Mostafa',
    email: 'laila.mostafa.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '58-1006',
      studentType: STUDENT_TYPES.NORMAL,
      major: MAJORS.DMET,
      currentSemester: 8,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      workflowStatus: NORMAL_WORKFLOW_STATUSES.NOT_STARTED,
    },
  },
  {
    fullName: 'Hassan Tamer',
    email: 'hassan.tamer.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '58-1007',
      studentType: STUDENT_TYPES.NORMAL,
      major: MAJORS.CS,
      currentSemester: 9,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      // Swap Expired needs a swap deadline in the past; the seed day is before it (calendar.js)
      workflowStatus: NORMAL_WORKFLOW_STATUSES.SCHEDULE_ASSIGNED,
      blockingStep: null,
    },
  },
  {
    fullName: 'Salma Rami',
    email: 'salma.rami.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '58-1008',
      studentType: STUDENT_TYPES.NORMAL,
      major: MAJORS.DMET,
      currentSemester: 10,
      academicStanding: ACADEMIC_STANDING.PROBATION,
      workflowStatus: NORMAL_WORKFLOW_STATUSES.SWAP_COMPLETED,
      blockingStep: null,
    },
  },
  {
    fullName: 'Karim Fawzy',
    email: 'karim.fawzy.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '58-1009',
      studentType: STUDENT_TYPES.NORMAL,
      major: MAJORS.CS,
      currentSemester: 7,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      workflowStatus: NORMAL_WORKFLOW_STATUSES.NOT_STARTED,
    },
  },
  {
    fullName: 'Hadeer Sameh',
    email: 'hadeer.sameh.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '55-2002',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.CS,
      currentSemester: 3, // advising students are in semesters 3–10 (AGENTS.md §11, Req 59)
      academicStanding: ACADEMIC_STANDING.PROBATION,
      advisingReason: ADVISING_REASONS.MORE_THAN_TWO_FAILED,
      assignedAdvisor: advisors[1]._id,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.DRAFT,
      blockingStep: 'Advisor draft',
    },
  },
  {
    fullName: 'Mostafa Adel',
    email: 'mostafa.adel.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '55-2003',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.DMET,
      currentSemester: 4,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      advisingReason: ADVISING_REASONS.UNATTENDED_COURSES,
      assignedAdvisor: advisors[2]._id,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.READY_FOR_STUDENT_REVIEW,
      blockingStep: 'Student review',
    },
  },
  {
    fullName: 'Rana Khalil',
    email: 'rana.khalil.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '55-2004',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.CS,
      currentSemester: 3,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      advisingReason: ADVISING_REASONS.TRANSFER,
      assignedAdvisor: advisors[1]._id,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.CHANGE_REQUEST_PENDING,
      blockingStep: 'Change request',
    },
  },
  {
    fullName: 'Noha Emad',
    email: 'noha.emad.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '55-2005',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.DMET,
      currentSemester: 4,
      academicStanding: ACADEMIC_STANDING.PROBATION,
      consecutiveProbationSemesters: 2, // REQ-118: warning-email evaluation scenario.
      advisingReason: ADVISING_REASONS.MORE_THAN_TWO_FAILED,
      assignedAdvisor: advisors[0]._id,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.PENDING_APPROVAL,
      blockingStep: 'Coordinator approval',
    },
  },
  {
    fullName: 'Amr Wael',
    email: 'amr.wael.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '55-2006',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.CS,
      currentSemester: 5,
      academicStanding: ACADEMIC_STANDING.PROBATION,
      advisingReason: ADVISING_REASONS.PROBATION,
      assignedAdvisor: advisors[0]._id,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.AWAITING_PAYMENT_CHOICE,
      blockingStep: 'Payment choice',
    },
  },
  {
    fullName: 'Dina Ashraf',
    email: 'dina.ashraf.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '55-2007',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.DMET,
      currentSemester: 6,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      advisingReason: ADVISING_REASONS.UNDECLARED_MAJOR,
      assignedAdvisor: advisors[2]._id,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.DEFERRED_TO_NEXT_INSTALLMENT,
      blockingStep: 'Next installment',
    },
  },
  {
    fullName: 'Seif Nader',
    email: 'seif.nader.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '55-2008',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.CS,
      currentSemester: 8,
      academicStanding: ACADEMIC_STANDING.PROBATION,
      advisingReason: ADVISING_REASONS.UNATTENDED_COURSES,
      assignedAdvisor: advisors[1]._id,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.READY_TO_PROCESS,
      blockingStep: 'Processing',
    },
  },
  {
    fullName: 'Mariam Tarek',
    email: 'mariam.tarek.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '55-2009',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.DMET,
      currentSemester: 9,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      advisingReason: ADVISING_REASONS.TRANSFER,
      assignedAdvisor: advisors[2]._id,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.PROCESSED,
    },
  },
  {
    fullName: 'Yara Essam',
    email: 'yara.essam.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    isActive: false,
    studentProfile: {
      studentId: '55-2010',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.CS,
      currentSemester: 10,
      academicStanding: ACADEMIC_STANDING.PROBATION,
      advisingReason: ADVISING_REASONS.PROBATION,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.REOPENED,
      blockingStep: 'Student review',
    },
  },
  {
    // REQ-61: a repeat from another semester with satisfiable prerequisites.
    fullName: 'Reem Sami',
    email: 'reem.sami.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '55-2011',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.CS,
      currentSemester: 5,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      advisingReason: ADVISING_REASONS.UNATTENDED_COURSES,
      assignedAdvisor: advisors[0]._id,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.NOT_STARTED,
    },
  },
  {
    // The one REAL inbox in the seed: lets the team check that password-reset codes reach a GUC
    // Outlook mailbox. List it in EMAIL_REAL_RECIPIENTS so its emails aren't redirected.
    fullName: 'Adam Elebiary',
    email: 'adam.elebiary@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: '55-2012',
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.CS,
      currentSemester: 6,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      advisingReason: ADVISING_REASONS.MORE_THAN_TWO_FAILED,
      assignedAdvisor: advisors[0]._id,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.NOT_STARTED,
    },
  },
  fullMandatoryAllowanceStudent(advisors[0]._id),
  probationThresholdStudent(advisors[0]._id),
  bachelorHumanitiesStudent(advisors[0]._id),
  {
    fullName: 'Youssef Adel',
    email: 'extra-hours.graduation.demo@student.guc.edu.eg',
    role: ROLES.STUDENT,
    studentProfile: {
      studentId: EXTRA_HOURS_GRADUATION_STUDENT_ID,
      studentType: STUDENT_TYPES.ADVISING,
      major: MAJORS.CS,
      currentSemester: 10,
      academicStanding: ACADEMIC_STANDING.GOOD_STANDING,
      advisingReason: ADVISING_REASONS.TRANSFER,
      assignedAdvisor: advisors[0]._id,
      workflowStatus: ADVISING_WORKFLOW_STATUSES.NOT_STARTED,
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

    // REQ-14: who advised each advising student and since when. Farida was reassigned to Mona
    // after Youssef Ibrahim left the advising system, so her history keeps both advisors.
    // Assigned right after Youssef's removal email (10:00 that day)
    const since = daysAgo(HISTORY.advisorsAssigned, '12:00');
    const handover = since;
    await User.bulkWrite(
      studentDocs
        .filter((student) => student.studentProfile?.assignedAdvisor)
        .map(({ _id, studentProfile: { studentId, assignedAdvisor: advisor } }) => ({
          updateOne: {
            filter: { _id },
            update: {
              $set: {
                'studentProfile.advisorHistory':
                  studentId === '55-2001'
                    ? [
                        {
                          advisor: advisors[3]._id,
                          from: daysAgo(HISTORY.advisorsFirstAdded, '12:00'),
                          to: handover,
                        },
                        { advisor, from: handover, to: null },
                      ]
                    : [{ advisor, from: since, to: null }],
              },
            },
          },
        })),
    );

    context.users = {
      admin: staffDocs.find((u) => u.role === ROLES.ADMIN),
      coordinator: staffDocs.find((u) => u.role === ROLES.COORDINATOR),
      advisors,
      demoStudents: studentDocs,
    };

    return `${staffDocs.length} staff, ${studentDocs.length} demo students`;
  },
};
