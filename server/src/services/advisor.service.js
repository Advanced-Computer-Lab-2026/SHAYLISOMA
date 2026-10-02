import { ROLES } from '../constants/enums.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';

const ADVISOR_FIELDS = '_id fullName email isActive advisorProfile';

// REQ-11: this membership list is separate from the student directory's advisor filter.
export function listAdvisors(query) {
  return paginate(
    User,
    { role: ROLES.ADVISOR, 'advisorProfile.isInAdvisingSystem': true },
    { query, select: ADVISOR_FIELDS },
  );
}

export async function lookupAdvisor(email) {
  const advisor = await User.findOne({ email, role: ROLES.ADVISOR }).select(ADVISOR_FIELDS);
  if (!advisor) {
    throw new AppError(404, 'No advisor account uses this email. Check the email and try again', [
      { field: 'email', message: 'Enter the GUC email of an existing advisor account' },
    ]);
  }
  return advisor;
}

// REQ-11: a conditional update prevents duplicate adds from overwriting the membership date.
export async function addAdvisor(id) {
  const advisor = await User.findOneAndUpdate(
    { _id: id, role: ROLES.ADVISOR, 'advisorProfile.isInAdvisingSystem': { $ne: true } },
    {
      $set: {
        'advisorProfile.isInAdvisingSystem': true,
        'advisorProfile.addedAt': new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).select(ADVISOR_FIELDS);
  if (advisor) return advisor;

  const existing = await User.findOne({ _id: id, role: ROLES.ADVISOR }).select('_id');
  if (!existing) throw new AppError(404, 'Advisor account not found');
  throw new AppError(
    409,
    'This advisor is already in the advising system. Refresh the advisor list',
  );
}

// REQ-12: remove membership without deleting the account, assignments, or past actions.
export async function removeAdvisor(id) {
  const advisor = await User.findOneAndUpdate(
    { _id: id, role: ROLES.ADVISOR, 'advisorProfile.isInAdvisingSystem': true },
    {
      $set: {
        'advisorProfile.isInAdvisingSystem': false,
        'advisorProfile.removedAt': new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).select(ADVISOR_FIELDS);
  if (advisor) return advisor;

  const existing = await User.findOne({ _id: id, role: ROLES.ADVISOR }).select('_id');
  if (!existing) throw new AppError(404, 'Advisor account not found');
  throw new AppError(409, 'This advisor is not in the advising system. Refresh the advisor list');
}
