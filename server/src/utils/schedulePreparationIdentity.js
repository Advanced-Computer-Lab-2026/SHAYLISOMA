import { createHash } from 'node:crypto';

export const schedulePreparationCaseId = (student, term) =>
  createHash('sha256')
    .update('SCHEDULE_PREPARATION:' + term + ':' + student)
    .digest('hex');
export const schedulePreparationSource = (student, term) =>
  schedulePreparationCaseId(student, term).slice(0, 24);
