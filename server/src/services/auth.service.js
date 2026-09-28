import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

// Same message for "no such email" and "wrong password" so attackers can't discover valid emails.
const INVALID_CREDENTIALS = 'Incorrect email or password';
// Compared against when the email doesn't exist, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

/** REQ-1: log in with GUC email + password. There is no sign-up; only active accounts may log in. */
export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordMatches = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, DUMMY_HASH).then(() => false);

  if (!user || !passwordMatches) {
    throw new AppError(401, INVALID_CREDENTIALS);
  }
  if (!user.isActive) {
    throw new AppError(403, 'This account has been deactivated. Please contact the administrator');
  }

  return user;
}

/** The logged-in user with the student's assigned advisor filled in (used by the client on load). */
export async function getCurrentUser(userId) {
  const user = await User.findById(userId).populate(
    'studentProfile.assignedAdvisor',
    'fullName email',
  );
  if (!user) throw new AppError(401, 'Please log in to continue');
  return user;
}
