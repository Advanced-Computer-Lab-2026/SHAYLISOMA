import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// Load server/.env when it exists; real environment variables always win.
try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
} catch {
  // no .env file: rely on the process environment
}

const emptyToUndefined = (value) => (value === '' ? undefined : value);
const optional = z.preprocess(emptyToUndefined, z.string().optional());

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string({ error: 'MONGO_URI is missing' }).min(1, 'MONGO_URI is missing'),
  JWT_SECRET: z
    .string({ error: 'JWT_SECRET is missing' })
    .min(32, 'JWT_SECRET must be at least 32 characters'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  SEED_PASSWORD: optional,
  SMTP_HOST: optional,
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: optional,
  // Gmail shows App Passwords as 'abcd efgh ijkl mnop': the spaces aren't part of it
  SMTP_PASS: z.preprocess(
    (value) => emptyToUndefined(typeof value === 'string' ? value.replace(/\s+/g, '') : value),
    z.string().optional(),
  ),
  EMAIL_FROM: optional,
  EMAIL_OVERRIDE_TO: optional,
  EMAIL_REAL_RECIPIENTS: optional,
  // REQ-116: optional until calendar integration is configured; never use JWT_SECRET for encryption.
  // REQ-91: never allow a live Stripe key.
  STRIPE_SECRET_KEY: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^sk_test_/)
      .optional(),
  ),
  STRIPE_WEBHOOK_SECRET: z.preprocess(emptyToUndefined, z.string().startsWith('whsec_').optional()),
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  GOOGLE_REDIRECT_URI: z.preprocess(emptyToUndefined, z.url().optional()),
  CALENDAR_ENCRYPTION_KEY: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^[a-f\d]{64}$/i, 'Use a random 32-byte hex encryption key')
      .optional(),
  ),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('\n❌ Invalid server environment. Check server/.env (see server/.env.example):');
  for (const issue of parsed.error.issues) {
    console.error(`   • ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
});
