// Owner: Person 1. Read-only data for the public Welcome page (no login needed).
// Only the current term's name and key dates: nothing about any user.
import { Router } from 'express';
import { AcademicTerm } from '../models/AcademicTerm.js';

const router = Router();

const KEY_DATE_FIELDS =
  'season academicYear startDate teachingStartDate advisingDeadline swapDeadline teachingEndDate';

router.get('/key-dates', async (_req, res) => {
  const term = await AcademicTerm.findOne({ isCurrent: true }).select(KEY_DATE_FIELDS);
  res.json({ data: term ? term.toJSON() : null });
});

export default router;
