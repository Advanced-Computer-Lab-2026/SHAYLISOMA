// Lena (99-8119) and Adam (55-2012) test students: report, verify and (only with --apply) add the
// records in seed/data/studentFixtures.js. A dry run is the default and never writes.
//
//   node server/src/seed/studentFixtures.js                       dry run against server/.env
//   node server/src/seed/studentFixtures.js --env <file>          use another env file
//   node server/src/seed/studentFixtures.js --apply --expect-db <database name> [flags]
//                                                                 write the planned changes
//     --reset-lena-password        once: set Lena's password to SEED_PASSWORD
//     --deactivate-duplicate-adam  deactivate the local "Adam Elebiary (Demo)" 99-8118 copy
//     --allow-real-email           the inbox owner agreed to a real REQ-118 email
//
// Never prints passwords, hashes, connection strings or SMTP settings.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const valueOf = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const envIndex = args.indexOf('--env');
const envFile =
  envIndex >= 0
    ? resolve(args[envIndex + 1] ?? '')
    : fileURLToPath(new URL('../../.env', import.meta.url));
const known = new Set([
  '--env',
  '--expect-db',
  '--apply',
  '--reset-lena-password',
  '--deactivate-duplicate-adam',
  '--allow-real-email',
]);
const unknown = args.filter(
  (arg, i) => !known.has(arg) && !['--env', '--expect-db'].includes(args[i - 1]),
);
if (unknown.length) {
  console.error(`Unknown option(s): ${unknown.join(' ')}`);
  process.exit(1);
}
try {
  process.loadEnvFile(envFile);
} catch {
  console.error('Could not read the env file. Pass --env <path to server/.env>.');
  process.exit(1);
}

const { env } = await import('../config/env.js');
if (env.isProduction || env.NODE_ENV === 'production') {
  console.error('Refusing to run with NODE_ENV=production.');
  process.exit(1);
}
const { default: mongoose } = await import('mongoose');
const { default: bcrypt } = await import('bcryptjs');
const fixtures = await import('./data/studentFixtures.js');
const { verifyLena, verifyLenaStored, verifyAdam } = await import('./studentFixtureChecks.js');
const { assignAdvisor } = await import('../services/advisorAssignment.service.js');
const { setAccountActive } = await import('../services/user.service.js');

const apply = flag('--apply');
const expectedDb = valueOf('--expect-db');
// A write must name its database, so it can never land on the wrong one
if (apply && !expectedDb) {
  console.error('--apply needs --expect-db <database name>.');
  process.exit(1);
}
// No index builds or collection creation from a report run
mongoose.set('autoIndex', false);
mongoose.set('autoCreate', false);

const line = (text = '') => console.info(text);
const money = (n) => `EGP ${Number(n).toLocaleString('en-US')}`;

try {
  await mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 15000,
    autoIndex: false,
    autoCreate: false,
  });
  const db = mongoose.connection.db;
  line(`Database: ${db.databaseName}`);
  if (expectedDb && db.databaseName !== expectedDb)
    throw new Error(`Connected to ${db.databaseName}, expected ${expectedDb}. Nothing was done.`);
  line(`Mode: ${apply ? 'APPLY' : 'DRY RUN (nothing is written)'}`);

  const state = await fixtures.loadFixtureState();
  const passwordMatches = {
    lena: state.lena
      ? await bcrypt.compare(env.SEED_PASSWORD ?? '', state.lena.user.passwordHash)
      : null,
    adam: state.adam
      ? await bcrypt.compare(env.SEED_PASSWORD ?? '', state.adam.user.passwordHash)
      : null,
  };
  const plan = fixtures.planFixtures(state, {
    env,
    resetLenaPassword: flag('--reset-lena-password'),
    deactivateDuplicate: flag('--deactivate-duplicate-adam'),
    allowRealEmail: flag('--allow-real-email'),
    passwordMatches,
    // A missing Lena is recreated with the owner's own address, as the seed and sync do
    lenaEmail: process.env.LENA_LOGIN_EMAIL,
  });

  line(
    `Current term: ${state.term?.season} ${state.term?.academicYear} (deadlines are not changed)`,
  );
  line(`Advisor: ${state.advisor?.fullName ?? 'missing'} (${fixtures.FIXTURE_ADVISOR_EMAIL})`);
  line();
  line('ACCOUNTS (identity is never changed)');
  for (const [label, s] of [
    ['Lena', state.lena],
    ['Adam', state.adam],
    ['Adam copy', state.duplicate],
  ]) {
    if (!s) {
      line(`  ${label}: not in this database`);
      continue;
    }
    const p = s.user.studentProfile ?? {};
    const pw =
      label === 'Adam copy'
        ? ''
        : `, password ${passwordMatches[label.toLowerCase()] ? 'matches' : 'does NOT match'} SEED_PASSWORD`;
    line(
      `  ${label}: ${s.user.fullName} · ${p.studentId} · ${s.user.isActive ? 'active' : 'INACTIVE'} · ` +
        `email domain ${s.user.email.split('@')[1]}${pw}`,
    );
    line(
      `    semester ${p.currentSemester} · GPA ${p.gpa ?? '—'} · ${p.completedHours ?? 0} h · ${p.academicStanding} · ` +
        `probation count ${p.consecutiveProbationSemesters ?? 0} · ${p.workflowStatus} · wallet ${money(p.walletBalance ?? 0)}`,
    );
    line(
      `    ${s.results.length} course results · preferences ${s.preferences ? 'yes' : 'no'} · ` +
        `${s.walletTransactions.length} wallet transactions · ${s.installments.length} installments` +
        (s.receipts.length
          ? ` · REQ-118 receipt ${s.receipts.map((r) => r.state).join(', ')}`
          : ''),
    );
  }
  if (state.duplicate) {
    const refs = await fixtures.countReferences(db, state.duplicate.user._id);
    line(
      `    copy's records (kept): ${
        Object.entries(refs)
          .map(([c, n]) => `${c} ${n}`)
          .join(', ') || 'none'
      }`,
    );
  }

  line();
  line("LENA: SYNTHETIC TRANSCRIPT (built from this database's catalogue)");
  const h = plan.lenaHistory;
  if (h) {
    line(
      `  ${h.results.length} results · GPA ${h.profile.gpa} · ${h.profile.completedHours} completed hours · ` +
        `${h.profile.academicStanding} · ${h.profile.consecutiveProbationSemesters} consecutive probation semesters`,
    );
    for (const t of h.trajectory)
      line(
        `  after semester ${t.semester} (${t.period} ${t.academicYear}): GPA ${t.gpa} ${t.isProbation ? 'PROBATION' : ''}`,
      );
    const special = h.results.filter((r) => r.status !== 'PASSED' || r.period === 'FIRST_MAKEUP');
    for (const r of special)
      line(`  ${r.code.padEnd(9)} ${r.period} ${r.academicYear} ${r.grade ?? '—'} ${r.status}`);
  }

  line();
  line('PLANNED CHANGES');
  const show = (label, steps) => {
    if (!steps.length) line(`  ${label}: nothing to change`);
    for (const s of steps) {
      line(`  ${label}: ${s.detail}`);
      if (s.op === 'update-profile')
        for (const [path, value] of Object.entries(s.set))
          line(
            `      ${path.replace('studentProfile.', '')}: ${s.before[path] ?? '—'} -> ${value}`,
          );
    }
  };
  show('Lena', plan.lena);
  show('Adam', plan.adam);
  show('Adam copy', plan.duplicate);
  for (const note of plan.notes) line(`  note: ${note}`);
  for (const block of plan.blocked) line(`  BLOCKED: ${block}`);

  line();
  line('ELIGIBILITY CHECKS (real business rules, nothing saved)');
  const checks = [
    ...(h ? await verifyLena(state, h, state.lena?.user ?? null) : []),
    ...(state.adam ? await verifyAdam(state) : []),
  ];
  // Once Lena's records are stored, read them back through the real services as well
  const stored = state.lena?.results.length
    ? await verifyLenaStored(state.lena.user._id, state.advisor)
    : [];
  if (stored.length) checks.push(...stored);
  for (const c of checks)
    line(`  ${c.ok ? 'PASS' : 'FAIL'}  ${c.label}${c.detail ? ` — ${c.detail}` : ''}`);

  if (apply) {
    if (plan.blocked.length) throw new Error('Not applied: resolve the BLOCKED items first.');
    if (checks.some((c) => !c.ok)) throw new Error('Not applied: an eligibility check failed.');
    await fixtures.applyFixtures(state, plan, {
      password: env.SEED_PASSWORD,
      assignAdvisor,
      setAccountActive,
      bcrypt,
    });
    line();
    line('Applied. Run again without --apply to see the new state.');
  } else {
    line();
    line('Dry run only. Nothing was written.');
  }
} catch (error) {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
