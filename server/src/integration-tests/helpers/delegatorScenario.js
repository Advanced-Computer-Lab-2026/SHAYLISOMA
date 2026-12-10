import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../../models/User.js';
import { AcademicTerm } from '../../models/AcademicTerm.js';
import { Course } from '../../models/Course.js';
import { CourseOffering } from '../../models/CourseOffering.js';
import { Slot } from '../../models/Slot.js';
import { StudentSchedule } from '../../models/StudentSchedule.js';
import { AdvisorWorkforceConfiguration } from '../../models/AdvisorWorkforceConfiguration.js';
import { createSlotChangeRequest } from '../../services/slotChangeRequest.service.js';

export const fixturePassword = 'DisposableDelegatorDemo2026!';
const DAY = 86_400_000;

export async function createDelegatorScenario() {
  if (
    mongoose.connection.host !== '127.0.0.1' ||
    !/^delegator_[a-f0-9]{12}$/.test(mongoose.connection.name)
  ) {
    throw Error('Delegator fixtures require a disposable loopback database');
  }
  const passwordHash = await bcrypt.hash(fixturePassword, 4);
  const [coordinator, source, first, second, leave, inactive] = await User.create(
    ['Coordinator', 'Source', 'First', 'Second', 'Leave', 'Inactive'].map((name, index) => ({
      fullName: 'Demo ' + name,
      email: name.toLowerCase() + '.delegator@guc.edu.eg',
      passwordHash,
      role: index ? 'ADVISOR' : 'COORDINATOR',
      isActive: index !== 5,
      ...(index && { advisorProfile: { isInAdvisingSystem: true } }),
    })),
  );
  const now = Date.now();
  const date = (days) => new Date(now + days * DAY);
  const dateLabel = (value) =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo' }).format(value);
  await AdvisorWorkforceConfiguration.create(
    [
      { _id: source._id, capacity: 1 },
      { _id: first._id, capacity: 2 },
      { _id: second._id, capacity: 2 },
      {
        _id: leave._id,
        capacity: 30,
        leaves: [{ startDate: dateLabel(date(-1)), endDate: dateLabel(date(1)) }],
      },
    ].map((setting) => ({ ...setting, updatedBy: coordinator._id, revision: 1 })),
  );
  const term = await AcademicTerm.create({
    season: 'WINTER',
    academicYear: '2026/2027',
    startDate: date(-7),
    endDate: date(70),
    teachingStartDate: date(-4),
    teachingEndDate: date(60),
    advisingDeadline: date(1),
    swapDeadline: date(10),
    isCurrent: true,
  });
  const course = await Course.create({
    code: 'CSEN 301',
    name: 'Delegator demo course',
    creditHours: 3,
    lectureHours: 2,
    type: 'CORE',
    majors: ['CS'],
  });
  const offering = await CourseOffering.create({
    course: course._id,
    term: term._id,
    isPublished: true,
    eligibleGroups: [{ major: 'CS', semester: 3 }],
  });
  const [original, alternative] = await Slot.create(
    ['SUN', 'MON'].map((day, index) => ({
      term: term._id,
      course: course._id,
      offering: offering._id,
      type: 'LECTURE',
      groupNumber: index + 1,
      capacity: 5,
      assignedCount: index ? 0 : 2,
      meetings: [{ day, startTime: '08:15', endTime: '09:45', room: 'Demo' }],
    })),
  );
  const students = await User.create(
    [1, 2].map((number) => ({
      fullName: 'Demo Slot Student ' + number,
      email: 'slot' + number + '.delegator@student.guc.edu.eg',
      role: 'STUDENT',
      passwordHash,
      studentProfile: {
        studentId: '58-100' + number,
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 3,
        workflowStatus: 'READY_FOR_STUDENT_REVIEW',
        assignedAdvisor: source._id,
        advisorHistory: [{ advisor: source._id, from: date(-4) }],
      },
    })),
  );
  await StudentSchedule.create(
    students.map((student) => ({
      term: term._id,
      student: student._id,
      source: 'ADVISING',
      items: [{ course: course._id, slots: [original._id] }],
    })),
  );
  const requests = [];
  for (const student of students) {
    requests.push(
      await createSlotChangeRequest(student, {
        originalSlot: String(original._id),
        preferenceNote: 'Disposable test request',
      }),
    );
  }
  return {
    coordinator,
    source,
    first,
    second,
    leave,
    inactive,
    students,
    requests,
    term,
    original,
    alternative,
  };
}
