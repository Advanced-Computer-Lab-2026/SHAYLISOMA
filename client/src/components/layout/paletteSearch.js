import { ROLES, STUDENT_TYPES } from '../../constants/enums';
import { labelFor } from '../../constants/labels';
import { academicTermsApi } from '../../features/academicTerms/api';
import { advisorStudentsApi } from '../../features/advisorStudents/api';
import { advisorsApi } from '../../features/advisors/api';
import { coursesApi } from '../../features/courses/api';
import { notificationsApi } from '../../features/notifications/api';
import { offeringsApi } from '../../features/offerings/api';
import { registrationApi } from '../../features/registration/api';
import { studentsApi } from '../../features/students/api';
import { usersApi } from '../../features/users/api';

const PER_SOURCE = 4;
const has = (text, lower) =>
  String(text ?? '')
    .toLowerCase()
    .includes(lower);

// Things people type that are not a page's name: each lands on the page that does it
const ACTIONS = {
  [ROLES.STUDENT]: [
    {
      label: 'Swap my schedule',
      to: '/swaps',
      words: 'swap trade change group tutorial find a student',
      studentType: STUDENT_TYPES.NORMAL,
    },
    {
      label: 'Download my schedule',
      to: '/my-schedule',
      words: 'download pdf print timetable week',
    },
    {
      label: 'Ask to change a class',
      to: '/slot-change-requests',
      words: 'slot change move class request',
      studentType: STUDENT_TYPES.ADVISING,
    },
    {
      label: 'Download my transcript',
      to: '/transcript',
      words: 'transcript grades gpa pdf results',
      studentType: STUDENT_TYPES.ADVISING,
    },
    {
      label: 'See my degree map',
      to: '/transcript?view=map',
      words: 'degree map prerequisites remaining courses',
      studentType: STUDENT_TYPES.ADVISING,
    },
    {
      label: 'Pay for extra hours',
      to: '/approved-extra-hours',
      words: 'pay payment extra hours stripe wallet installment',
      studentType: STUDENT_TYPES.ADVISING,
    },
  ],
  [ROLES.ADVISOR]: [
    {
      label: 'Build a schedule',
      to: '/advising-students?scheduleStatus=NOT_STARTED',
      words: 'build create advising schedule draft new',
    },
    {
      label: 'Review slot-change requests',
      to: '/advising-slot-change-requests',
      words: 'approve reject slot change decide',
    },
    {
      label: 'Request extra hours for a student',
      to: '/extra-hours-requests/new',
      words: 'extra hours credit request',
    },
  ],
  [ROLES.COORDINATOR]: [
    {
      label: 'Assign an advisor',
      to: '/students?studentType=ADVISING',
      words: 'assign advisor student',
    },
    {
      label: 'Add an advisor',
      to: '/advisors',
      words: 'add remove advisor advising system',
    },
    {
      label: 'Assign schedule groups',
      to: '/schedule-templates',
      words: 'assign group template normal students tutorial',
    },
    {
      label: 'Review extra-hours requests',
      to: '/extra-hours-requests',
      words: 'approve reject extra hours decide',
    },
    { label: 'See what is waiting', to: '/pending-work', words: 'pending work blocked stuck' },
  ],
  [ROLES.ADMIN]: [
    { label: 'Add a course', to: '/courses/new', words: 'new create course catalogue' },
    {
      label: 'Import courses from CSV',
      to: '/courses',
      words: 'import csv upload courses',
    },
    {
      label: 'Activate or deactivate an account',
      to: '/users',
      words: 'activate deactivate disable account user',
    },
    {
      label: 'Publish a course offering',
      to: '/course-offerings',
      words: 'publish unpublish offering groups slots',
    },
    { label: 'Set the current term', to: '/academic-terms', words: 'term semester deadline' },
  ],
};

export function actionResults(user, lower) {
  if (!lower) return [];
  const studentType = user?.studentProfile?.studentType;
  return (ACTIONS[user?.role] ?? [])
    .filter((action) => !action.studentType || action.studentType === studentType)
    .filter((action) => has(action.label, lower) || has(action.words, lower))
    .map((action) => ({
      key: `action-${action.label}`,
      label: action.label,
      kind: 'Action',
      group: 'Actions',
      to: action.to,
    }));
}

const studentLabel = (student) =>
  `${student.fullName} · ${student.studentProfile?.studentId ?? ''}`;

// One entry per kind of record. `run` answers with rows already shaped for the palette; a
// source that fails (or that the role may not read) is simply left out.
function sourcesFor(user) {
  const role = user?.role;
  const staffStudents = {
    group: 'Students',
    run: async (term) =>
      ((await studentsApi.list({ search: term, limit: PER_SOURCE })).data ?? []).map((student) => ({
        key: `student-${student._id}`,
        label: studentLabel(student),
        kind: labelFor(student.studentProfile?.workflowStatus),
        to: `/students?selected=${student._id}`,
      })),
  };
  if (role === ROLES.ADMIN)
    return [
      staffStudents,
      {
        group: 'Accounts',
        run: async (term) =>
          ((await usersApi.list({ search: term, limit: PER_SOURCE })).data ?? [])
            .filter((account) => account.role !== ROLES.STUDENT)
            .map((account) => ({
              key: `user-${account._id}`,
              label: `${account.fullName} · ${account.email}`,
              kind: labelFor(account.role),
              to: `/users/${account._id}`,
            })),
      },
      {
        group: 'Courses',
        run: async (term) =>
          ((await coursesApi.list(1, PER_SOURCE, term)).data ?? []).map((course) => ({
            key: `course-${course._id}`,
            label: `${course.code} · ${course.name}`,
            kind: `${course.creditHours} h`,
            to: `/courses/${course._id}`,
          })),
      },
      {
        group: 'Course offerings',
        // The offerings list carries only the course's id, so its code and name come from
        // the catalogue search for the same text
        run: async (term) => {
          const [courses, offerings] = await Promise.all([
            coursesApi.list(1, 50, term),
            offeringsApi.list({ search: term, page: 1, limit: PER_SOURCE }),
          ]);
          const byId = new Map((courses.data ?? []).map((course) => [String(course._id), course]));
          return (offerings.data ?? []).map((offering) => {
            const course = byId.get(String(offering.course?._id ?? offering.course));
            return {
              key: `offering-${offering._id}`,
              label: course ? `${course.code} offering · ${course.name}` : 'Course offering',
              kind: offering.isPublished ? 'Published' : 'Unpublished',
              to: `/course-offerings/${offering._id}`,
            };
          });
        },
      },
      {
        group: 'Academic terms',
        run: async (term) =>
          ((await academicTermsApi.list(1, term)).data ?? []).slice(0, PER_SOURCE).map((row) => ({
            key: `term-${row._id}`,
            label: `${labelFor(row.season)} ${row.academicYear}`,
            kind: row.isCurrent ? 'Current term' : 'Term',
            to: '/academic-terms',
          })),
      },
    ];
  if (role === ROLES.COORDINATOR)
    return [
      staffStudents,
      {
        group: 'Advisors',
        run: async (term) =>
          ((await advisorsApi.list(1, term)).data ?? []).slice(0, PER_SOURCE).map((advisor) => ({
            key: `advisor-${advisor._id}`,
            label: `${advisor.fullName} · ${advisor.email}`,
            kind: 'Advisor',
            to: '/advisors',
          })),
      },
    ];
  if (role === ROLES.ADVISOR)
    return [
      {
        group: 'My advising students',
        run: async (term) =>
          ((await advisorStudentsApi.list({ search: term, limit: PER_SOURCE })).data ?? []).flatMap(
            (student) => [
              {
                key: `student-${student._id}`,
                label: studentLabel(student),
                kind: labelFor(student.studentProfile?.workflowStatus),
                to: `/advising-students/${student._id}`,
              },
              {
                key: `build-${student._id}`,
                label: `Build ${student.fullName.split(' ')[0]}’s schedule`,
                kind: 'Action',
                to: `/advising-schedules/${student._id}`,
              },
            ],
          ),
      },
    ];
  if (role === ROLES.STUDENT)
    return [
      {
        group: 'My courses',
        run: async (term) => {
          const lower = term.toLowerCase();
          const mine = (await registrationApi.mine()).data;
          return (mine?.courses ?? mine?.items ?? [])
            .map((item) => item.course ?? item)
            .filter((course) => has(course?.code, lower) || has(course?.name, lower))
            .slice(0, PER_SOURCE)
            .map((course) => ({
              key: `course-${course._id}`,
              label: `${course.code} · ${course.name}`,
              kind: 'Registered',
              to: `/registered-courses/${course._id}`,
            }));
        },
      },
      {
        group: 'Notifications',
        run: async (term) => {
          const lower = term.toLowerCase();
          return ((await notificationsApi.list({ limit: 50 })).data ?? [])
            .filter((note) => has(note.title, lower) || has(note.message, lower))
            .slice(0, PER_SOURCE)
            .map((note) => ({
              key: `note-${note._id}`,
              label: note.title,
              kind: note.isRead ? 'Read' : 'Unread',
              to: note.link || '/notifications',
            }));
        },
      },
    ];
  return [];
}

/** Everything in the app that matches `term`, for the signed-in role. Never rejects. */
export async function searchRecords(user, term) {
  const sources = sourcesFor(user);
  const answers = await Promise.allSettled(sources.map((source) => source.run(term)));
  return answers.flatMap((answer, index) =>
    answer.status === 'fulfilled'
      ? answer.value.map((row) => ({ ...row, group: sources[index].group }))
      : [],
  );
}
