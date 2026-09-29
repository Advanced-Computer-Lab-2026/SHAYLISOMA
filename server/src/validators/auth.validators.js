import { z } from 'zod';
import { OTP_LENGTH, isGucEmail } from '../constants/rules.js';

export const gucEmail = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address'))
  .refine(isGucEmail, 'Use your GUC email (@guc.edu.eg or @student.guc.edu.eg)');

export const newPassword = z
  .string({ error: 'Password is required' })
  .min(8, 'Use at least 8 characters')
  .max(128, 'Use at most 128 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number');

// REQ-1
export const loginSchema = z.object({
  email: gucEmail,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required'),
});

// REQ-2
export const forgotPasswordSchema = z.object({
  email: gucEmail,
});

// REQ-2
export const resetPasswordSchema = z.object({
  email: gucEmail,
  otp: z
    .string({ error: 'Enter the code from the email' })
    .trim()
    .regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `The code has ${OTP_LENGTH} digits`),
  newPassword,
});
