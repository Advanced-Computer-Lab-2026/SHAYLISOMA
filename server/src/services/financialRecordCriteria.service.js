import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { ROLES } from '../constants/enums.js';
import { TIMEZONE } from '../constants/rules.js';
import { escapeRegex, searchFilter } from '../utils/query.js';

dayjs.extend(utc);
dayjs.extend(timezone);
const cairoStart = (date) => dayjs.tz(date + ' 00:00', TIMEZONE).toDate();
// REQ-99/100: internal read-only criteria builder called AFTER the staff permission check.
export async function financialRecordCriteria(query) {
  const match = {};
  const search = query.search?.trim();
  if (search) {
    const users = await User.find({
      role: ROLES.STUDENT,
      ...searchFilter(search, ['studentProfile.studentId']),
    })
      .select('_id')
      .lean();
    const regex = escapeRegex(search);
    match.$or = [
      { student: { $in: users.map((user) => new mongoose.Types.ObjectId(String(user._id))) } },
      {
        $expr: {
          $regexMatch: { input: { $ifNull: [{ $toString: '$request' }, ''] }, regex, options: 'i' },
        },
      },
      { reference: { $regex: regex, $options: 'i' } },
      { recordReference: { $regex: regex, $options: 'i' } },
    ];
  }
  if (query.settlementOption) match.settlementOption = query.settlementOption;
  if (query.status) match.status = query.status;
  if (query.fromDate || query.toDate) {
    match.relevantAt = { $type: 'date' };
    if (query.fromDate) match.relevantAt.$gte = cairoStart(query.fromDate);
    if (query.toDate) {
      // Add a CALENDAR day first, then resolve its Cairo offset (23/25-hour days are valid).
      const nextDate = dayjs
        .utc(query.toDate + 'T00:00:00.000Z')
        .add(1, 'day')
        .format('YYYY-MM-DD');
      match.relevantAt.$lt = cairoStart(nextDate);
    }
  }
  return Object.keys(match).length ? [{ $match: match }] : [];
}
