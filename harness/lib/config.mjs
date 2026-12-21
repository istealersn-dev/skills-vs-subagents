import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const experimentRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)));

export const paths = {
  experimentRoot,
  repoRoot: resolve(experimentRoot, '../..'),
  appDir: join(experimentRoot, 'app'),
  tasksDir: join(experimentRoot, 'tasks'),
  hiddenTestsDir: join(experimentRoot, 'hidden-tests'),
  auditsDir: join(experimentRoot, 'audits'),
  setupsDir: join(experimentRoot, 'setups'),
  resultsDir: resolve(process.env.RESULTS_DIR ?? join(experimentRoot, 'results')),
  runsRoot: resolve(process.env.RUNS_ROOT ?? join(homedir(), 'runs', 'skills-vs-subagents'))
};

export const settings = {
  claudeBin: process.env.CLAUDE_BIN ?? 'claude',
  model: process.env.MODEL ?? 'sonnet',
  maxTurns: Number(process.env.MAX_TURNS ?? 60),
  runTimeoutMs: Number(process.env.RUN_TIMEOUT_MIN ?? 25) * 60_000,
  limitBackoffMs: Number(process.env.LIMIT_BACKOFF_MIN ?? 30) * 60_000,
  maxLimitRetries: Number(process.env.MAX_LIMIT_RETRIES ?? 12)
};

export const setupDirs = { A: 'A-plain', C: 'C-skill', D: 'D-subagents' };
export const taskNames = { 1: '01-create-order', 2: '02-list-orders', 3: '03-payments', 4: '04-discount-bug' };
export const hiddenTestTotals = { 1: 31, 2: 16, 3: 21, 4: 11 };
