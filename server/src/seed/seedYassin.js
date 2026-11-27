import { ACADEMIC_STANDING } from '../constants/enums.js';
import { PROBATION_GPA_THRESHOLD } from '../constants/rules.js';
import { probationThresholdStudent } from './data/users.js';
import { seedAdvisingStudent } from './seedAdvisingStudent.js';

// REQ-59
await seedAdvisingStudent(probationThresholdStudent, ({ gpa, standing }) => {
  if (gpa !== PROBATION_GPA_THRESHOLD || standing !== ACADEMIC_STANDING.PROBATION) {
    throw new Error('The course catalogue must supply a transcript with exactly 3.70 GPA.');
  }
});
