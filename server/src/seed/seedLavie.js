import { RESULT_STATUSES } from '../constants/enums.js';
import { fullMandatoryAllowanceStudent } from './data/users.js';
import { seedAdvisingStudent } from './seedAdvisingStudent.js';

// REQ-63
await seedAdvisingStudent(fullMandatoryAllowanceStudent, ({ results }) => {
  const mandatoryHours = results
    .filter(({ status }) => status === RESULT_STATUSES.FAILED)
    .reduce((sum, { creditHours }) => sum + creditHours, 0);
  if (mandatoryHours !== 30)
    throw new Error('The course catalogue must supply 30 failed credit hours.');
});
