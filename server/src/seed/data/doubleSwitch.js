import bcrypt from 'bcryptjs';
import { MAJORS, ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import { ScheduleTemplate } from '../../models/ScheduleTemplate.js';
import { User } from '../../models/User.js';
import { assignTemplate } from '../../services/scheduleAssignment.service.js';
import { submitSwapRequest } from '../../services/swap.service.js';

// Tutorial 1 is used by the direct-swap demos. Each of these students wants the next
// student's timetable, with the last student requesting the first student's timetable.
const cycle = [
  {
    fullName: 'Nour Farid',
    login: 'nour',
    studentId: '65-5301',
    groupNumber: 1,
    tutorialNumber: 2,
  },
  {
    fullName: 'Ziad Fathy',
    login: 'ziad',
    studentId: '65-5302',
    groupNumber: 2,
    tutorialNumber: 2,
  },
  {
    fullName: 'Dina Samir',
    login: 'dina',
    studentId: '65-5303',
    groupNumber: 1,
    tutorialNumber: 3,
  },
];

export const doubleSwitchSeeder = {
  name: 'Double Switch',
  async run({ term, password }) {
    const passwordHash = await bcrypt.hash(password, 10);
    const members = [];
    for (const { fullName, login, studentId, groupNumber, tutorialNumber } of cycle) {
      const template = await ScheduleTemplate.findOne({
        term: term._id,
        major: MAJORS.CS,
        semester: 5,
        groupNumber,
        tutorialNumber,
        isPublished: true,
      }).orFail();
      const student = await User.create({
        fullName,
        email: `double.${login}.demo@student.guc.edu.eg`,
        passwordHash,
        role: ROLES.STUDENT,
        studentProfile: {
          studentId,
          studentType: STUDENT_TYPES.NORMAL,
          major: MAJORS.CS,
          currentSemester: 5,
        },
      });
      await assignTemplate({ studentId: student._id, templateId: template._id });
      members.push({ student, template });
    }
    // REQ-35: create ordinary open requests. Discovery belongs to the running alert worker.
    for (const [index, { student }] of members.entries()) {
      const next = members[(index + 1) % members.length];
      await submitSwapRequest(student, { desiredGroupIds: [next.template._id] });
    }
    return '3 open requests for Nour → Ziad → Dina → Nour';
  },
};
