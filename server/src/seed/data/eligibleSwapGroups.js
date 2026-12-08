import dayjs from 'dayjs';
import { AcademicTerm } from '../../models/AcademicTerm.js';
import { Course } from '../../models/Course.js';
import { CourseOffering } from '../../models/CourseOffering.js';
import { ScheduleTemplate } from '../../models/ScheduleTemplate.js';
import { Slot } from '../../models/Slot.js';
import { demoTerm, termCalendar } from './calendar.js';
import { buildCourseTimeline } from './courseTimelines.js';

// REQ-34: additive demo fixtures; never alter a student's schedule or existing slot.
export const eligibleSwapGroupsSeeder = {
  name: 'Eligible swap group examples',
  async run(context) {
    const source = await ScheduleTemplate.findOne({
      term: context.term._id,
      major: 'CS',
      semester: 5,
      groupNumber: 1,
      tutorialNumber: 1,
    }).populate({ path: 'slots', populate: { path: 'course' } });
    if (!source) throw new Error('Seed standard CS semester 5 groups before swap examples');
    const courseIds = [...new Set(source.slots.map((slot) => String(slot.course._id)))];
    const extra = await Course.findOneAndUpdate(
      { code: 'CSEN 934' },
      {
        $setOnInsert: {
          name: 'Swap eligibility demo elective',
          creditHours: 2,
          lectureHours: 2,
          tutorialHours: 0,
          labHours: 0,
          type: 'ELECTIVE',
          majors: ['CS'],
          recommendedSemester: 5,
          offeringSeasons: ['WINTER'],
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
    const offering = await CourseOffering.findOneAndUpdate(
      { course: extra._id, term: context.term._id },
      {
        $setOnInsert: {
          isPublished: true,
          eligibleGroups: [{ major: 'CS', semester: 5 }],
          instructors: ['Demo instructor'],
          // Sprint 3: every published offering has its timeline, this demo elective included
          assessments: buildCourseTimeline(extra, context.term, [{ major: 'CS', semester: 5 }]),
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
    const extraSlots = [];
    let meetingIndex = 0;
    for (const [type, hours] of [
      ['LECTURE', extra.lectureHours],
      ['TUTORIAL', extra.tutorialHours],
      ['LAB', extra.labHours],
    ]) {
      if (!hours) continue;
      const meetings = Array.from({ length: Math.ceil(hours / 2) }, () => {
        const index = meetingIndex++;
        return {
          day: ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'][index % 6],
          startTime: index < 6 ? '06:00' : '06:45',
          endTime: index < 6 ? '06:30' : '07:15',
          room: 'REQ34 demo room',
        };
      });
      const slot = await Slot.findOneAndUpdate(
        { offering: offering._id, type, groupNumber: 934 },
        {
          $setOnInsert: {
            course: extra._id,
            term: context.term._id,
            meetings,
            capacity: 25,
            assignedCount: 0,
          },
        },
        { upsert: true, returnDocument: 'after' },
      );
      extraSlots.push(slot._id);
    }
    const original = source.slots.map((slot) => slot._id);
    const missing = source.slots
      .filter((slot) => String(slot.course._id) !== courseIds[0])
      .map((slot) => slot._id);
    for (const [groupNumber, slots] of [
      [91, missing],
      [92, [...original, ...extraSlots]],
      [93, [...missing, ...extraSlots]],
    ]) {
      await ScheduleTemplate.updateOne(
        { term: context.term._id, major: 'CS', semester: 5, groupNumber },
        { $setOnInsert: { slots, isPublished: true } },
        { upsert: true },
      );
    }
    // A complete historical template with the exact same course codes proves the term boundary.
    // (the Winter term two years before the current one)
    const past = termCalendar(dayjs(demoTerm.startDate).subtract(2, 'year').toDate());
    const historical = await AcademicTerm.findOneAndUpdate(
      { season: past.season, academicYear: past.academicYear },
      {
        $setOnInsert: {
          startDate: past.startDate,
          endDate: past.endDate,
          teachingStartDate: past.teachingStartDate,
          teachingEndDate: past.teachingEndDate,
          advisingDeadline: past.advisingDeadline,
          swapDeadline: past.swapDeadline,
          isCurrent: false,
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
    const historicalSlots = [];
    for (const slot of source.slots) {
      const pastOffering = await CourseOffering.findOneAndUpdate(
        { course: slot.course._id, term: historical._id },
        { $setOnInsert: { isPublished: true, eligibleGroups: [{ major: 'CS', semester: 5 }] } },
        { upsert: true, returnDocument: 'after' },
      );
      const pastSlot = await Slot.findOneAndUpdate(
        { offering: pastOffering._id, type: slot.type, groupNumber: slot.groupNumber },
        {
          $setOnInsert: {
            course: slot.course._id,
            term: historical._id,
            meetings: slot.meetings.toObject(),
            capacity: 25,
            assignedCount: 0,
          },
        },
        { upsert: true, returnDocument: 'after' },
      );
      historicalSlots.push(pastSlot._id);
    }
    await ScheduleTemplate.updateOne(
      { term: historical._id, major: 'CS', semester: 5, groupNumber: 94 },
      { $setOnInsert: { slots: historicalSlots, isPublished: true } },
      { upsert: true },
    );
    return 'groups 91 (missing), 92 (extra), 93 (different), 94 (historical); current registrations unchanged';
  },
};
