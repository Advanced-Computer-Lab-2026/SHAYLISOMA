import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const argumentsFromUser = process.argv.slice(2);

async function findTests(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await findTests(fullPath)));
    else if (entry.name.endsWith('.test.js')) files.push(fullPath);
  }
  return files;
}

if (argumentsFromUser.some((argument) => argument !== '--live')) {
  console.error('Usage: node server/src/integration-tests/run-team-tests.js [--live]');
  process.exitCode = 1;
} else if (argumentsFromUser.includes('--live') && !process.env.SCHEDULE_TEST_MONGO_URI) {
  console.error('Live tests require SCHEDULE_TEST_MONGO_URI pointing to a MongoDB replica set.');
  process.exitCode = 1;
} else {
  const tests = [
    ...(await findTests(path.join(repoRoot, 'server/src'))),
    ...(await findTests(path.join(repoRoot, 'client/src/features/schedules/tests'))),
  ].sort();
  const child = spawn(process.execPath, ['--test', ...tests], {
    cwd: repoRoot,
    stdio: 'inherit',
    env: process.env,
  });
  const [code] = await once(child, 'exit');
  process.exitCode = code ?? 1;
}
