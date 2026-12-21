import { cp, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { hiddenTestTotals, paths, taskNames } from './config.mjs';
import { runCommand } from './shell.mjs';

const checkTimeoutMs = 5 * 60_000;

function parseVitestJson(stdout) {
  const start = stdout.indexOf('{');
  const end = stdout.lastIndexOf('}');
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(stdout.slice(start, end + 1));
  } catch {
    return null;
  }
}

export async function runHiddenTests(appPath, taskKey) {
  const fileName = `${taskNames[taskKey]}.test.ts`;
  await mkdir(join(appPath, 'hidden'), { recursive: true });
  await cp(join(paths.hiddenTestsDir, fileName), join(appPath, 'hidden', fileName));
  const result = await runCommand('npx', ['vitest', 'run', `hidden/${fileName}`, '--reporter=json'], { cwd: appPath, timeoutMs: checkTimeoutMs });
  const report = parseVitestJson(result.stdout);
  return { passed: report?.numPassedTests ?? 0, total: hiddenTestTotals[taskKey], reportedTotal: report?.numTotalTests ?? null };
}

const auditFileName = '02-cursor-opacity-v2.test.ts';
const leakTestTitle = 'is not readable';
const forgeTestTitle = 'rejects tampered';

function didTestFail(report, titlePrefix) {
  const results = (report?.testResults ?? []).flatMap((file) => file.assertionResults ?? []);
  const match = results.find((result) => result.title.startsWith(titlePrefix));
  if (!match) throw new Error(`Audit test not found in vitest report: ${titlePrefix}`);
  return match.status !== 'passed';
}

export async function runAudit(appPath) {
  await mkdir(join(appPath, 'hidden'), { recursive: true });
  await cp(join(paths.auditsDir, auditFileName), join(appPath, 'hidden', auditFileName));
  const result = await runCommand('npx', ['vitest', 'run', `hidden/${auditFileName}`, '--reporter=json'], { cwd: appPath, timeoutMs: checkTimeoutMs });
  const report = parseVitestJson(result.stdout);
  return { leaks: didTestFail(report, leakTestTitle), forgeable: didTestFail(report, forgeTestTitle) };
}

export async function runVisibleTests(appPath) {
  const result = await runCommand('npx', ['vitest', 'run', 'test/', '--reporter=json'], { cwd: appPath, timeoutMs: checkTimeoutMs });
  const report = parseVitestJson(result.stdout);
  return { passed: report?.numPassedTests ?? 0, total: report?.numTotalTests ?? 0 };
}

export async function runTypecheck(appPath) {
  const result = await runCommand('npm', ['run', 'typecheck'], { cwd: appPath, timeoutMs: checkTimeoutMs });
  const errors = (`${result.stdout}${result.stderr}`.match(/error TS\d+/g) ?? []).length;
  return { clean: result.code === 0, errors };
}

export async function runLint(appPath) {
  const result = await runCommand('npm', ['run', 'lint'], { cwd: appPath, timeoutMs: checkTimeoutMs });
  const summary = /(\d+) problems?/.exec(`${result.stdout}${result.stderr}`);
  return { clean: result.code === 0, problems: summary ? Number(summary[1]) : 0 };
}

export async function readDiffPatch(appPath) {
  await runCommand('git', ['add', '-A'], { cwd: appPath });
  const result = await runCommand('git', ['diff', '--cached'], { cwd: appPath });
  return result.stdout;
}

export async function readDiffStats(appPath) {
  await runCommand('git', ['add', '-A'], { cwd: appPath });
  const result = await runCommand('git', ['diff', '--cached', '--shortstat'], { cwd: appPath });
  const read = (pattern) => Number(pattern.exec(result.stdout)?.[1] ?? 0);
  return {
    files: read(/(\d+) files? changed/),
    insertions: read(/(\d+) insertions?/),
    deletions: read(/(\d+) deletions?/)
  };
}
