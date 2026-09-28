import { z } from 'zod';
import { isGucEmail } from '../constants/rules.js';

export const gucEmail = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address'))
  .refine(isGucEmail, 'Use your GUC email (@guc.edu.eg or @student.guc.edu.eg)');

// REQ-1
export const loginSchema = z.object({
  email: gucEmail,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required'),
});
