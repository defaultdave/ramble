import 'server-only';
import { z } from 'zod';
import {
  EmailAddressSchema,
  EmailAllowlistSchema,
  EmailSenderSchema,
} from '@/lib/email/address';
import { emailAdapterNames } from '@/lib/email/message';
import { emailModes } from '@/lib/email/route';
import { emailSettingIssues } from '@/lib/email/settings';
import { loopbackHosts, seedTargets } from '@/lib/seed/target';
import { storageProviderNames, storageSettingIssues } from '@/lib/storage';

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

const apiCredential = z.string().min(1).max(256);
// Long enough that guessing it is out of reach. The dev mailbox counts wrong guesses per source
// address, but a right secret is never refused, so length is the real protection.
const sharedSecret = z.string().min(32).max(256);

// A dashboard that stores an empty value should read as "not configured", not as an invalid one.
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (value === '' ? undefined : value),
    schema.optional(),
  );

// Zod runs every check even after `.max()` fails, so the pattern check passes an over-long value
// without walking it: only the length issue is reported.
const hostname = z
  .string()
  .max(253)
  .refine(
    (value) => value.length > 253 || /^[A-Za-z0-9.-]+$/.test(value),
    'not a hostname',
  );

const httpsUrl = z.url({ protocol: /^https$/ });

const schema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    APP_URL: z.url().default('http://localhost:3000'),
    DATABASE_URL: postgresUrl.optional(),
    DATABASE_URL_UNPOOLED: postgresUrl.optional(),
    VERCEL: z.string().optional(),
    VERCEL_ENV: optional(z.enum(['production', 'preview', 'development'])),
    VERCEL_GIT_COMMIT_SHA: optional(z.string().max(64)),
    // Read only by the seed command, which refuses to run unless this says what the database is.
    SEED_TARGET: optional(z.enum(seedTargets)),
    // The database host the seed may write to; it must equal the DATABASE_URL host for every target but local.
    SEED_HOST: optional(hostname),
    // Sends the Neon HTTP driver (dbRead) to a local stand-in for Neon's endpoint, so a local build can
    // read the docker-compose database (`pnpm db:http`). Refused in a Vercel production or preview deployment.
    NEON_HTTP_ENDPOINT: optional(z.url({ protocol: /^http$/ })),
    EMAIL_MODE: z.enum(emailModes).default('sink'),
    EMAIL_PROVIDER: z.enum(emailAdapterNames).default('fake'),
    EMAIL_ALLOWLIST: EmailAllowlistSchema.default([]),
    EMAIL_FROM: EmailSenderSchema.optional(),
    EMAIL_REPLY_TO: EmailAddressSchema.optional(),
    RESEND_API_KEY: apiCredential.optional(),
    POSTMARK_SERVER_TOKEN: apiCredential.optional(),
    EMAIL_WEBHOOK_SECRET: sharedSecret.optional(),
    DEV_MAILBOX_SECRET: sharedSecret.optional(),
    STORAGE_PROVIDER: z.enum(storageProviderNames).default('fake'),
    BLOB_PUBLIC_READ_WRITE_TOKEN: optional(apiCredential),
    BLOB_PRIVATE_READ_WRITE_TOKEN: optional(apiCredential),
    SENTRY_DSN: optional(httpsUrl),
    SENTRY_BROWSER_DSN: optional(httpsUrl),
    AXIOM_TOKEN: optional(z.string().min(8).max(256).regex(/^\S+$/)),
    AXIOM_DATASET: optional(z.string().regex(/^[A-Za-z0-9_-]{1,128}$/)),
    // Signs the form-guard token. Read only when a guest form renders or is submitted, which throws if it is unset outside development and test.
    FORM_GUARD_SECRET: z.string().min(32).optional(),
    // Derives every capability link (manage, confirmation). Read when a link is made or checked, which throws if it is unset outside test: a token opens a booking, so there is no stand-in in development.
    CAPABILITY_TOKEN_SECRET: optional(sharedSecret),
    // Signs Better Auth's session cookie. Read when sign-in or a session is first used, which throws if it is unset in production; elsewhere a fixed stand-in is used.
    BETTER_AUTH_SECRET: optional(sharedSecret),
    // Keys the hash a sign-in link's token is stored under. Same rule as above; rotating it voids the links waiting to be used, which last 5 minutes.
    SIGN_IN_LINK_SECRET: optional(sharedSecret),
    // Bearer secret for POST /api/pulse. Unset, the route refuses everyone.
    PULSE_SECRET: optional(sharedSecret),
    // Lets the pulse take a manual time (`asOf`) so the demo can show tomorrow's jobs. Off unless set to "on".
    DEMO_CLOCK: optional(z.enum(['on', 'off'])).default('off'),
    // Lets search engines index the site; a preview deployment stays out whatever this says. Off unless set to "on".
    SITE_INDEXING: optional(z.enum(['on', 'off'])).default('off'),
    // Better Stack heartbeat the pulse pings after a clean run. The URL carries a token, so it is never logged.
    BETTERSTACK_HEARTBEAT_URL: optional(httpsUrl),
  })
  .superRefine((value, ctx) => {
    for (const { name, message } of emailSettingIssues(value)) {
      ctx.addIssue({ code: 'custom', path: [name], message });
    }
  })
  .superRefine((value, ctx) => {
    for (const { name, message } of storageSettingIssues(value)) {
      ctx.addIssue({ code: 'custom', path: [name], message });
    }
  })
  .superRefine((value, ctx) => {
    if (!value.NEON_HTTP_ENDPOINT) return;
    // The messages never repeat the value: it may carry credentials.
    if (value.VERCEL_ENV === 'production' || value.VERCEL_ENV === 'preview') {
      ctx.addIssue({
        code: 'custom',
        path: ['NEON_HTTP_ENDPOINT'],
        message: 'Must not be set in a production or preview deployment',
      });
    }
    if (!loopbackHosts.includes(new URL(value.NEON_HTTP_ENDPOINT).hostname)) {
      ctx.addIssue({
        code: 'custom',
        path: ['NEON_HTTP_ENDPOINT'],
        message: 'Must point at localhost, 127.0.0.1, or ::1',
      });
    }
  })
  .superRefine((value, ctx) => {
    if (!value.AXIOM_TOKEN !== !value.AXIOM_DATASET) {
      ctx.addIssue({
        code: 'custom',
        path: [value.AXIOM_TOKEN ? 'AXIOM_DATASET' : 'AXIOM_TOKEN'],
        message: 'AXIOM_TOKEN and AXIOM_DATASET are set together or not at all',
      });
    }
    if (value.NODE_ENV === 'test') return;
    // next build evaluates layouts that import this module; CI builds with no database.
    if (process.env.NEXT_PHASE === 'phase-production-build') return;
    for (const name of ['DATABASE_URL', 'DATABASE_URL_UNPOOLED'] as const) {
      if (!value[name]) {
        ctx.addIssue({
          code: 'custom',
          path: [name],
          message: 'Required outside test',
        });
      }
    }
  });

function readEnv() {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

export const env = readEnv();

/** `env.APP_URL` has a default, so this is what says whether the variable was set. */
export const appUrlConfigured = (process.env.APP_URL ?? '') !== '';
