import { AcademicTerm } from '../../models/AcademicTerm.js';
import { demoTerm } from './calendar.js';

// REQ-16: demonstration dates, not an official university calendar. They follow the seed day
// (calendar.js), so the advising deadline is always ahead during a demo.
export const academicTermsSeeder = {
  name: 'Academic terms',
  async run(context) {
    const { season, academicYear, name, startDate, endDate, teachingStartDate, teachingEndDate } =
      demoTerm;
    context.term = await AcademicTerm.create({
      season,
      academicYear,
      startDate,
      endDate,
      teachingStartDate,
      teachingEndDate,
      advisingDeadline: demoTerm.advisingDeadline,
      swapDeadline: demoTerm.swapDeadline,
      isCurrent: true,
    });
    return name;
  },
};
