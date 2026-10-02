import { AcademicTerm } from '../../models/AcademicTerm.js';
import { SEASONS } from '../../constants/enums.js';

// REQ-16: demonstration dates, not an official university calendar.
export const academicTermsSeeder = {
  name: 'Academic terms',
  async run(context) {
    context.term = await AcademicTerm.create({
      season: SEASONS.WINTER,
      academicYear: '2026/2027',
      startDate: '2026-09-19T00:00:00+03:00',
      endDate: '2027-02-11T23:59:00+02:00',
      teachingStartDate: '2026-09-19T08:15:00+03:00',
      teachingEndDate: '2027-01-14T17:15:00+02:00',
      advisingDeadline: '2026-10-12T23:59:00+03:00',
      swapDeadline: '2026-10-15T23:59:00+03:00',
      isCurrent: true,
    });
    return 'Winter 2026/2027';
  },
};
