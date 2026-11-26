// Owner: Person 10 — REQ-57, REQ-58
import { SchedulingPreference } from '../../models/SchedulingPreference.js';
import { PREFERENCE_KINDS, STUDENT_TYPES } from '../../constants/enums.js';

export const schedulingPreferencesSeeder = {
  name: 'Scheduling preferences',

  async run(context) {
    const advisingStudents = context.users.demoStudents.filter(
      (student) => student.studentProfile?.studentType === STUDENT_TYPES.ADVISING,
    );

    if (advisingStudents.length < 3) {
      throw new Error('Scheduling preferences seeder requires at least 3 advising students');
    }

    const [farida, hadeer, mostafa] = advisingStudents;

    await SchedulingPreference.create([
      {
        student: farida._id,
        term: context.term._id,
        items: [
          {
            kind: PREFERENCE_KINDS.PREFERRED_DAY,
            value: 'SUN',
            priority: 1,
          },
          {
            kind: PREFERENCE_KINDS.PREFERRED_TIME,
            value: '08:15-11:30',
            priority: 2,
          },
          {
            kind: PREFERENCE_KINDS.AVOIDED_DAY,
            value: 'THU',
            priority: 3,
          },
          {
            kind: PREFERENCE_KINDS.PREFERRED_GROUP,
            value: '1',
            priority: 4,
          },
        ],
        note: 'Prefer morning classes and Sunday when possible.',
      },

      {
        student: hadeer._id,
        term: context.term._id,
        items: [
          {
            kind: PREFERENCE_KINDS.DAY_OFF,
            value: 'WED',
            priority: 1,
          },
          {
            kind: PREFERENCE_KINDS.PREFERRED_TIME,
            value: '10:00-14:00',
            priority: 2,
          },
          {
            kind: PREFERENCE_KINDS.AVOIDED_TIME,
            value: '08:15-09:45',
            priority: 3,
          },
        ],
        note: 'Wednesday preferred as a day off.',
      },

      {
        student: mostafa._id,
        term: context.term._id,
        items: [
          {
            kind: PREFERENCE_KINDS.PREFERRED_GROUP,
            value: '2',
            priority: 1,
          },
          {
            kind: PREFERENCE_KINDS.PREFERRED_DAY,
            value: 'MON',
            priority: 2,
          },
        ],
        note: 'Group 2 is preferred if available.',
      },

      // REQ-62: the Not Started student also has preferences, so they can be seen at the moment
      // the draft is created, not only once a draft exists
      ...advisingStudents
        .filter((student) => student.email === 'adam.elebiary@student.guc.edu.eg')
        .map((adam) => ({
          student: adam._id,
          term: context.term._id,
          items: [
            { kind: PREFERENCE_KINDS.DAY_OFF, value: 'THU', priority: 1 },
            { kind: PREFERENCE_KINDS.AVOIDED_TIME, value: '15:45-17:15', priority: 2 },
            { kind: PREFERENCE_KINDS.PREFERRED_TIME, value: '10:00-13:15', priority: 3 },
          ],
          note: 'I work on Thursdays and late afternoons.',
        })),
    ]);

    return `${await SchedulingPreference.countDocuments()} scheduling preferences`;
  },
};
