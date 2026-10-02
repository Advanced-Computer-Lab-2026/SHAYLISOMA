import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';

const ACCOUNT_FIELDS = '_id fullName email role isActive studentProfile.studentId';

// REQ-10: select only the account information needed by the Administrator.
export function listUsers(query) {
  const filter = searchFilter(query.search, ['fullName', 'email', 'studentProfile.studentId']);
  if (query.role) filter.role = query.role;
  if (query.accountStatus) filter.isActive = query.accountStatus === 'ACTIVE';
  return paginate(User, filter, { query, select: ACCOUNT_FIELDS });
}

export async function getUser(id) {
  const user = await User.findById(id).select(ACCOUNT_FIELDS);
  if (!user) throw new AppError(404, 'User account not found');
  return user;
}

// REQ-10: a targeted atomic update preserves all profiles, schedules, and history.
export async function setAccountActive(id, isActive) {
  const user = await User.findOneAndUpdate(
    { _id: id },
    { $set: { isActive } },
    { returnDocument: 'after', runValidators: true },
  ).select(ACCOUNT_FIELDS);
  if (!user) throw new AppError(404, 'User account not found');
  return user;
}
