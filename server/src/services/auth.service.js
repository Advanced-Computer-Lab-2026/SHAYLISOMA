import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import {
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_MINUTES,
} from '../constants/rules.js';
import { passwordResetEmail } from '../emails/passwordResetEmail.js';
import { User } from '../models/User.js';
import { isDelegatorEvaluationEmail } from '../utils/delegatorEvaluationIdentity.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { explainEmailError, sendEmail } from '../utils/email.js';
import { verifyToken } from '../utils/token.js';

// Same message for "no such email" and "wrong password" so attackers can't discover valid emails.
const INVALID_CREDENTIALS = 'Incorrect email or password';
// Compared against when the email doesn't exist, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

// The client always gets the same answer (so accounts can't be discovered), but developers
// need to know why no email arrived. Development only: production logs nothing.
const devNote = (message) => {
  if (!env.isProduction) console.info(`📧 Password reset: ${message}`);
};

/** REQ-1: log in with GUC email + password. There is no sign-up; only active accounts may log in. */
export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordMatches = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, DUMMY_HASH).then(() => false);

  if (!user || !passwordMatches || (env.isProduction && isDelegatorEvaluationEmail(user.email))) {
    throw new AppError(401, INVALID_CREDENTIALS);
  }
  if (!user.isActive) {
    throw new AppError(403, 'This account has been deactivated. Please contact the administrator');
  }

  return user;
}

/**
 * REQ-3: end the session on the server, not only in the browser. Bumping sessionVersion makes
 * requireAuth refuse this token (and any copy of it) from now on. A missing, expired or already
 * ended token has nothing left to end, so logging out always succeeds.
 */
export async function logout(token) {
  if (!token) return;
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return;
  }
  const version = payload.v ?? 0;
  // Only bump while this token is still current (`null` also matches accounts without the field)
  await User.updateOne(
    { _id: payload.sub, sessionVersion: version === 0 ? { $in: [0, null] } : version },
    { $inc: { sessionVersion: 1 } },
  );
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

/**
 * REQ-2 (step 1): email a one-time code to the user's GUC email.
 * Always "succeeds" for unknown or deactivated emails so nobody can discover which accounts exist.
 * A new code is only sent once per cooldown; within it the previous code stays valid.
 */
export async function requestPasswordReset(email) {
  const user = await User.findOne({ email }).select('+resetOtpExpiresAt');
  if (!user) return devNote(`no email sent: no account uses ${email}`);
  if (!user.isActive) return devNote(`no email sent: ${email} is deactivated`);

  const now = Date.now();
  if (user.resetOtpExpiresAt) {
    const sentAt = user.resetOtpExpiresAt.getTime() - OTP_TTL_MINUTES * 60_000;
    const waitSeconds = Math.ceil((sentAt + OTP_RESEND_COOLDOWN_SECONDS * 1000 - now) / 1000);
    if (waitSeconds > 0) {
      return devNote(
        `no new email sent to ${email}: the previous code is still valid (new one allowed in ${waitSeconds}s)`,
      );
    }
  }

  const otp = randomInt(0, 10 ** OTP_LENGTH)
    .toString()
    .padStart(OTP_LENGTH, '0');
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        resetOtpHash: await bcrypt.hash(otp, 10), // stored hashed, like a password
        resetOtpExpiresAt: new Date(now + OTP_TTL_MINUTES * 60_000),
        resetOtpAttempts: 0,
      },
    },
  );

  try {
    await sendEmail({ to: user.email, ...passwordResetEmail({ firstName: user.firstName, otp }) });
  } catch (error) {
    console.error(`Password reset email failed: ${explainEmailError(error)}`);
    // Forget the unsent code, or the 60 s resend cooldown would silently swallow the retry
    await User.updateOne(
      { _id: user._id },
      { $unset: { resetOtpHash: 1, resetOtpExpiresAt: 1, resetOtpAttempts: 1 } },
    );
    throw new AppError(502, "We couldn't send the email right now. Please try again");
  }
}

/** REQ-2 (step 2): check the code and set the new password. The code works once, for 10 minutes. */
export async function resetPassword({ email, otp, newPassword }) {
  const invalidCode = (message) => new AppError(400, message, [{ field: 'otp', message }]);

  // Count this attempt atomically BEFORE checking, so parallel guesses can't skip the limit
  const user = await User.findOneAndUpdate(
    {
      email,
      isActive: true,
      resetOtpHash: { $exists: true },
      resetOtpExpiresAt: { $gt: new Date() },
    },
    { $inc: { resetOtpAttempts: 1 } },
    { returnDocument: 'after' },
  ).select('+resetOtpHash +resetOtpAttempts');

  if (!user) throw invalidCode('This code is invalid or has expired. Request a new one');
  if (user.resetOtpAttempts > OTP_MAX_ATTEMPTS) {
    throw invalidCode('Too many wrong codes. Request a new one');
  }

  const matches = await bcrypt.compare(otp, user.resetOtpHash);
  if (!matches) {
    const left = OTP_MAX_ATTEMPTS - user.resetOtpAttempts;
    throw invalidCode(
      left > 0
        ? `Incorrect code. ${left} ${left === 1 ? 'try' : 'tries'} left`
        : 'Too many wrong codes. Request a new one',
    );
  }

  await user.setPassword(newPassword);
  await User.updateOne(
    { _id: user._id },
    {
      $set: { passwordHash: user.passwordHash, resetOtpAttempts: 0 },
      $inc: { sessionVersion: 1 }, // ends every older session (see requireAuth)
      $unset: { resetOtpHash: '', resetOtpExpiresAt: '' },
    },
  );
}
