import { ACADEMIC_STANDING, RESULT_STATUSES } from '../constants/enums.js';
import { bachelorHumanitiesStudent } from './data/users.js';
import { seedAdvisingStudent } from './seedAdvisingStudent.js';

// REQ-60
await seedAdvisingStudent(bachelorHumanitiesStudent, ({ results, standing }) => {
  if (
    standing !== ACADEMIC_STANDING.GOOD_STANDING ||
    results.filter(({ status }) => status === RESULT_STATUSES.FAILED).length !== 1
  ) {
    throw new Error('The fixture needs one failed humanities course and good standing.');
  }
});
