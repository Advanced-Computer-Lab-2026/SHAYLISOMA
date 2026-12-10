// Owner: Person 6 (Course offerings). Evaluation DB: "the current term with published
// offerings, slots …" (AGENTS.md §11). Built by a small deterministic timetabler, so every run gives
// the same result and these always hold (offerings.test.js checks them):
// - no room is used twice at the same time (the REQ-22 room rule);
// - GUC structure: every major + semester has GROUPS_PER_COHORT groups, and every group has
//   TUTORIALS_PER_GROUP tutorials. A group's tutorials share its lectures; each tutorial has its own
//   tutorial and lab classes. Every tutorial (a "study group" below) has a week with no clashes, so
//   Person 7's schedule templates can simply take "its group's lectures + its own classes";
// - 2 hours on the curriculum sheet = 1 weekly meeting of 1.5 hours.
// Every semester's courses are offered (not only odd ones) so every seeded student can be scheduled.
import { CourseOffering } from '../../models/CourseOffering.js';
import { Course } from '../../models/Course.js';
import { Slot } from '../../models/Slot.js';
import { COURSE_TYPES, DAYS, MAJORS, SLOT_TYPES } from '../../constants/enums.js';
import { createOfferingSchema } from '../../validators/courseOffering.validators.js';
import { COURSES, LANGUAGES, SEMESTER_OVERRIDES } from './courses.js';
import { buildCourseTimeline } from './courseTimelines.js';

export const GROUPS_PER_COHORT = 2; // groups per major + semester (each with its own lectures)
export const TUTORIALS_PER_GROUP = 3; // tutorials per group (each with its own tutorials and labs)
export const STUDY_GROUPS_PER_COHORT = GROUPS_PER_COHORT * TUTORIALS_PER_GROUP;
const GROUP_SIZE = 25;
const ELECTIVE_TUTORIALS = 2;
const DRAFT_OFFERINGS = ['DMET 911', 'DMET 913']; // left unpublished to demo REQ-27

const WEEK = [DAYS.SAT, DAYS.SUN, DAYS.MON, DAYS.TUE, DAYS.WED, DAYS.THU];
const PERIODS = [
  ['08:15', '09:45'],
  ['10:00', '11:30'],
  ['11:45', '13:15'],
  ['13:45', '15:15'],
  ['15:45', '17:15'],
];
// cell = one period on one day; ordered "first period of every day, then the second …"
const CELLS = PERIODS.flatMap((_, period) => WEEK.map((_, day) => ({ day, period })));
const ROOMS = {
  [SLOT_TYPES.LECTURE]: Array.from({ length: 12 }, (_, i) => `H${i + 1}`),
  [SLOT_TYPES.TUTORIAL]: ['C3', 'C5'].flatMap((b) =>
    [1, 2, 3].flatMap((floor) => Array.from({ length: 8 }, (_, i) => `${b}.${floor}0${i + 1}`)),
  ),
  [SLOT_TYPES.LAB]: ['C6', 'C7'].flatMap((b) =>
    [1, 2].flatMap((floor) => Array.from({ length: 8 }, (_, i) => `${b}.${floor}0${i + 1}`)),
  ),
};
const LECTURERS = [
  'Dr. Amira Fouad',
  'Dr. Hesham Ragab',
  'Dr. Nermine Salah',
  'Dr. Tamer Wahba',
  'Dr. Rasha Kamel',
  'Dr. Sherif Lotfy',
  'Dr. Dalia Mourad',
  'Dr. Waleed Saber',
  'Dr. Ingy Farouk',
  'Dr. Ayman Zaki',
  'Dr. Heba Shawky',
  'Dr. Khaled Ezzat',
];
const ASSISTANTS = [
  'Eng. Nada Hamed',
  'Eng. Ziad Mahmoud',
  'Eng. Reem Ossama',
  'Eng. Malak Hany',
  'Eng. Fady Samy',
  'Eng. Lina Gamal',
  'Eng. Adham Yehia',
  'Eng. Jana Refaat',
  'Eng. Hazem Morsy',
  'Eng. Rania Atef',
];

const meetingsFor = (hours) => Math.ceil(hours / 2);
const LANGUAGE_CODES = new Set(LANGUAGES.map(([code]) => code));
const isLanguage = (course) => LANGUAGE_CODES.has(course.code); // taught in small per-group classes
const semesterFor = (course, major) =>
  SEMESTER_OVERRIDES[course.code]?.[major] ?? course.recommendedSemester;
const groupKey = (major, semester, group, tutorial) => `${major}${semester}-G${group}-T${tutorial}`;
const lecturesKey = ({ major, semester }, group) => `${major}${semester}-G${group}-lectures`;
const GROUPS = Array.from({ length: GROUPS_PER_COHORT }, (_, i) => i + 1);

/** Pure: plans every Winter offering, its slots and meetings, plus each study group's slots. */
export function planWinterOfferings(courses = COURSES) {
  const core = courses.filter((c) => c.type !== COURSE_TYPES.ELECTIVE);
  const electives = courses.filter((c) => c.type === COURSE_TYPES.ELECTIVE);
  const busy = new Map(); // study group -> Set(cell index)
  const roomsInUse = CELLS.map(() => new Set());
  const isBusy = (key, cell) => busy.get(key)?.has(cell);
  const occupy = (keys, cell) =>
    keys.forEach((k) => busy.set(k, (busy.get(k) ?? new Set()).add(cell)));

  // Cohorts: who takes each course, and the study groups of each cohort
  const cohortsOf = (course) =>
    [MAJORS.CS, MAJORS.DMET]
      .filter((major) => course.majors.includes(major))
      .map((major) => ({ major, semester: semesterFor(course, major) }));
  // A group's tutorials: [{ key, group, tutorial }]
  const tutorialsOf = ({ major, semester }, group) =>
    Array.from({ length: TUTORIALS_PER_GROUP }, (_, i) => ({
      key: groupKey(major, semester, group, i + 1),
      group,
      tutorial: i + 1,
    }));
  // Every tutorial of a cohort, group by group
  const groupsOf = (cohort) => GROUPS.flatMap((group) => tutorialsOf(cohort, group));

  /** Picks `count` cells free for all `keys` with a free room; prefers a different day per meeting. */
  function place(keys, type, count, start = 0, avoid = new Set()) {
    const picked = [];
    for (const pass of ['spread', 'avoid', 'any']) {
      for (let step = 0; step < CELLS.length && picked.length < count; step += 1) {
        const index = (start + step) % CELLS.length;
        if (picked.some((p) => p.index === index)) continue;
        if (keys.some((k) => isBusy(k, index))) continue;
        if (pass !== 'any' && avoid.has(index)) continue;
        if (pass === 'spread' && picked.some((p) => CELLS[p.index].day === CELLS[index].day))
          continue;
        const room = ROOMS[type].find((r) => !roomsInUse[index].has(r));
        if (!room) continue;
        roomsInUse[index].add(room);
        picked.push({ index, room });
      }
      if (picked.length === count) break;
    }
    if (picked.length < count)
      throw new Error(`Timetable is full: cannot place a ${type} for ${keys[0]}`);
    picked.forEach((p) => occupy(keys, p.index));
    return picked.map(({ index, room }) => ({
      day: WEEK[CELLS[index].day],
      startTime: PERIODS[CELLS[index].period][0],
      endTime: PERIODS[CELLS[index].period][1],
      room,
      cell: index,
    }));
  }

  const plans = core.map((course, courseIndex) => ({
    course,
    courseIndex,
    cohorts: cohortsOf(course),
    slots: [],
  }));
  const studyGroups = new Map();
  const addToGroup = ({ key, group, tutorial }, cohort, slot) => {
    if (!studyGroups.has(key))
      studyGroups.set(key, { ...cohort, groupNumber: group, tutorialNumber: tutorial, slots: [] });
    studyGroups.get(key).slots.push(slot);
  };

  // 1) Lectures first, one per group: group N of every cohort taking the course attends it, so it
  //    needs a period that is free for all of that group's tutorials
  for (const plan of plans) {
    const { course, cohorts } = plan;
    if (!course.lectureHours || isLanguage(course)) continue;
    for (const group of GROUPS) {
      const members = cohorts.flatMap((cohort) =>
        tutorialsOf(cohort, group).map((t) => ({ ...t, cohort })),
      );
      const meetings = place(
        [...members.map((m) => m.key), ...cohorts.map((c) => lecturesKey(c, group))],
        SLOT_TYPES.LECTURE,
        meetingsFor(course.lectureHours),
        (group - 1) * 3,
      );
      const slot = {
        type: SLOT_TYPES.LECTURE,
        groupNumber: group,
        capacity: members.length * GROUP_SIZE,
        meetings,
      };
      plan.slots.push(slot);
      members.forEach((member) =>
        addToGroup(member, member.cohort, { code: course.code, ...slot }),
      );
    }
  }

  // 2) Then each study group's own classes (tutorials, labs, language classes), staggered per group
  for (const plan of plans) {
    const { course, cohorts, courseIndex } = plan;
    const parts = [
      [isLanguage(course) ? SLOT_TYPES.LECTURE : null, course.lectureHours],
      [SLOT_TYPES.TUTORIAL, course.tutorialHours],
      [SLOT_TYPES.LAB, course.labHours],
    ].filter(([type, hours]) => type && hours > 0);
    for (const [type, hours] of parts) {
      let groupNumber = 0;
      for (const cohort of cohorts) {
        groupsOf(cohort).forEach((member, i) => {
          groupNumber += 1;
          const start = (i * 7 + courseIndex * 5 + 6) % CELLS.length;
          const room = type === SLOT_TYPES.LECTURE ? SLOT_TYPES.TUTORIAL : type;
          const meetings = place([member.key], room, meetingsFor(hours), start);
          const slot = { type, groupNumber, capacity: GROUP_SIZE, meetings };
          plan.slots.push(slot);
          addToGroup(member, cohort, { code: course.code, ...slot });
        });
      }
    }
  }

  // 3) Electives: chosen individually, so they avoid semesters 9 and 10's shared lectures, and offer two
  //    tutorial times so each student can pick the one that fits their group's tutorials
  const seniorLectures = [MAJORS.CS, MAJORS.DMET].flatMap((major) =>
    [9, 10].flatMap((semester) => GROUPS.map((group) => lecturesKey({ major, semester }, group))),
  );
  const electiveCells = new Set();
  const electivePlans = electives.map((course, i) => {
    const own = `ELECTIVE ${course.code}`; // its lecture and tutorials never overlap each other
    const meetingsOf = (type, hours, start) => {
      const meetings = place(
        [own, ...seniorLectures],
        type,
        meetingsFor(hours),
        start,
        electiveCells,
      );
      meetings.forEach((m) => {
        electiveCells.add(m.cell);
        seniorLectures.forEach((k) => busy.get(k)?.delete(m.cell)); // electives may overlap each other
      });
      return meetings;
    };
    const slots = [
      {
        type: SLOT_TYPES.LECTURE,
        groupNumber: 1,
        capacity: 60,
        meetings: meetingsOf(SLOT_TYPES.LECTURE, course.lectureHours, i * 3),
      },
      ...Array.from({ length: ELECTIVE_TUTORIALS }, (_, g) => ({
        type: SLOT_TYPES.TUTORIAL,
        groupNumber: g + 1,
        capacity: 30,
        meetings: meetingsOf(SLOT_TYPES.TUTORIAL, course.tutorialHours, i * 3 + g + 1),
      })),
    ];
    return {
      course,
      cohorts: [9, 10].flatMap((s) => course.majors.map((major) => ({ major, semester: s }))),
      slots,
    };
  });

  const offerings = [...plans, ...electivePlans].map(({ course, cohorts, slots }, i) => ({
    courseCode: course.code,
    instructors: [
      ...(course.lectureHours ? [LECTURERS[i % LECTURERS.length]] : []),
      ...(course.tutorialHours || course.labHours ? [ASSISTANTS[i % ASSISTANTS.length]] : []),
    ],
    eligibleGroups: cohorts.map(({ major, semester }) => ({ major, semester })),
    isPublished: !DRAFT_OFFERINGS.includes(course.code),
    slots: slots.map(({ meetings, ...slot }) => ({
      ...slot,
      meetings: meetings.map(({ cell: _cell, ...meeting }) => meeting),
    })),
  }));

  return { offerings, studyGroups: [...studyGroups.values()] };
}

const slotKey = (code, type, groupNumber) => `${code}|${type}|${groupNumber}`;

export const offeringsSeeder = {
  name: 'Course offerings',
  async run(context) {
    if (!context.term) throw new Error('Run the academic terms seeder before course offerings');
    const termId = String(context.term._id);
    const courseIds = new Map(
      (await Course.find().select('code').lean()).map((c) => [c.code, String(c._id)]),
    );
    const { offerings, studyGroups } = planWinterOfferings();
    const coursesByCode = new Map(COURSES.map((course) => [course.code, course]));

    // Same rules as POST /course-offerings (REQ-22); the planner already guarantees no room clashes
    const inputs = offerings.map(({ courseCode, ...offering }) => {
      if (!courseIds.has(courseCode)) throw new Error(`Seed the course ${courseCode} first`);
      return createOfferingSchema.parse({
        ...offering,
        assessments: offering.isPublished
          ? buildCourseTimeline(
              coursesByCode.get(courseCode),
              context.term,
              offering.eligibleGroups,
            )
          : [],
        course: courseIds.get(courseCode),
        term: termId,
      });
    });
    const docs = await CourseOffering.insertMany(inputs.map(({ slots: _slots, ...o }) => o));
    const slots = await Slot.insertMany(
      inputs.flatMap(({ slots: list }, i) =>
        list.map((slot) => ({
          ...slot,
          offering: docs[i]._id,
          course: docs[i].course,
          term: docs[i].term,
        })),
      ),
    );

    // For Person 7's templates seeder: the slots each study group attends
    const codeOf = new Map(offerings.map((o, i) => [String(docs[i]._id), o.courseCode]));
    const slotIds = new Map(
      slots.map((s) => [slotKey(codeOf.get(String(s.offering)), s.type, s.groupNumber), s._id]),
    );
    // One study group per tutorial: Group N · Tutorial T (ScheduleTemplate.tutorialNumber)
    context.studyGroups = studyGroups.map(
      ({ major, semester, groupNumber, tutorialNumber, slots: list }) => ({
        major,
        semester,
        groupNumber,
        tutorialNumber,
        slotIds: list.map((s) => slotIds.get(slotKey(s.code, s.type, s.groupNumber))),
      }),
    );

    const published = inputs.filter((o) => o.isPublished).length;
    return `${docs.length} offerings (${published} published), ${slots.length} slots, ${context.studyGroups.length} study groups`;
  },
};
