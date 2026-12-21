import { cp, mkdir, rm, access } from 'node:fs/promises';
import { join } from 'node:path';
import { paths, setupDirs } from './config.mjs';
import { runCommand } from './shell.mjs';

const baselineDir = join(paths.runsRoot, 'baseline');
const excluded = new Set(['node_modules', 'hidden', 'dist']);

export function assertRunsRootIsOutsideRepo() {
  if (paths.runsRoot.startsWith(paths.repoRoot)) {
    throw new Error(`RUNS_ROOT must be outside ${paths.repoRoot} so parent CLAUDE.md files cannot leak into runs`);
  }
}

export async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export async function ensureBaseline() {
  if (await exists(join(baselineDir, 'node_modules'))) return baselineDir;
  await rm(baselineDir, { recursive: true, force: true });
  await mkdir(paths.runsRoot, { recursive: true });
  await cp(paths.appDir, baselineDir, {
    recursive: true,
    filter: (source) => !excluded.has(source.split('/').pop() ?? '')
  });
  const install = await runCommand('npm', ['ci'], { cwd: baselineDir });
  if (install.code !== 0) throw new Error(`npm ci failed: ${install.stderr.slice(-500)}`);
  return baselineDir;
}

export async function createRunWorkspace(runId, setupKey) {
  const baseline = await ensureBaseline();
  const runDir = join(paths.runsRoot, 'runs', runId);
  const appPath = join(runDir, 'app');
  await rm(runDir, { recursive: true, force: true });
  await mkdir(runDir, { recursive: true });
  await cp(baseline, appPath, { recursive: true });
  await cp(join(paths.setupsDir, setupDirs[setupKey]), appPath, { recursive: true });
  for (const args of [['init', '-q'], ['add', '-A'], ['-c', 'user.name=harness', '-c', 'user.email=harness@local', 'commit', '-q', '-m', 'baseline']]) {
    const result = await runCommand('git', args, { cwd: appPath });
    if (result.code !== 0) throw new Error(`git ${args[0]} failed: ${result.stderr}`);
  }
  return { runDir, appPath };
}
