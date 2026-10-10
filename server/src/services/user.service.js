import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';
import { ROLES } from '../constants/enums.js';
import { unassignStudents } from './advisor.service.js';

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
export async function setAccountActive(id, isActive, actorId) {
  // REQ-10: reject self-deactivation before any account data is changed.
  if (!isActive && actorId && String(id) === String(actorId)) {
    throw new AppError(409, "You can't deactivate your own account");
  }
  const user = await User.findOneAndUpdate(
    { _id: id },
    { $set: { isActive } },
    { returnDocument: 'after', runValidators: true },
  ).select(ACCOUNT_FIELDS);
  if (!user) throw new AppError(404, 'User account not found');
  // REQ-10/14: a deactivated advisor can't log in, so their advising students wait for the
  // Coordinator to reassign them (history is closed, not deleted), as after a removal (REQ-12)
  if (!isActive && user.role === ROLES.ADVISOR) await unassignStudents(user._id);
  return user;
}
