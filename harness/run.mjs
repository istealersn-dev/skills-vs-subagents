import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paths, settings, setupDirs, taskNames } from './lib/config.mjs';
import { runCommand, sleep } from './lib/shell.mjs';
import { assertRunsRootIsOutsideRepo, createRunWorkspace, exists } from './lib/workspace.mjs';
import { isLimitError, parseTranscript, runClaude } from './lib/claude.mjs';
import { runAudit, readDiffPatch, readDiffStats, runHiddenTests, runLint, runTypecheck, runVisibleTests } from './lib/checks.mjs';

function parseArgs(argv) {
  const options = { setups: Object.keys(setupDirs), tasks: Object.keys(taskNames).map(Number), reps: 1, startRep: 1 };
  for (let index = 0; index < argv.length; index += 2) {
    const [flag, value] = [argv[index], argv[index + 1]];
    if (flag === '--setups') options.setups = value.split(',');
    else if (flag === '--tasks') options.tasks = value.split(',').map(Number);
    else if (flag === '--reps') options.reps = Number(value);
    else if (flag === '--start-rep') options.startRep = Number(value);
    else throw new Error(`Unknown option ${flag}`);
  }
  for (const setup of options.setups) if (!setupDirs[setup]) throw new Error(`Unknown setup ${setup}`);
  for (const task of options.tasks) if (!taskNames[task]) throw new Error(`Unknown task ${task}`);
  return options;
}

function buildPlan({ setups, tasks, reps, startRep }) {
  const plan = [];
  for (let rep = startRep; rep <= reps; rep++)
    for (const task of tasks)
      for (const setup of setups) plan.push({ setup, task, rep, id: `${setup}-t${task}-r${rep}` });
  return plan;
}

const AUDITED_TASK = 2;

const log = (message) => console.log(`[${new Date().toISOString()}] ${message}`);

async function notify(message) {
  if (process.platform !== 'darwin') return;
  await runCommand('osascript', ['-e', `display notification "${message}" with title "skills-vs-subagents"`]);
}

async function executeAgent(job, prompt) {
  for (let attempt = 0; ; attempt++) {
    const { runDir, appPath } = await createRunWorkspace(job.id, job.setup);
    const claude = await runClaude(appPath, prompt);
    await writeFile(join(runDir, 'transcript.jsonl'), claude.stdout);
    const parsed = parseTranscript(claude.stdout);
    const hitLimit = (parsed.isError || !parsed.hasResult) && isLimitError(parsed, claude.stderr);
    if (hitLimit && attempt < settings.maxLimitRetries) {
      log(`${job.id}: limit reached, waiting ${settings.limitBackoffMs / 60000} min (attempt ${attempt + 1})`);
      await sleep(settings.limitBackoffMs);
      continue;
    }
    return { appPath, claude, parsed };
  }
}

async function scoreRun(appPath, task) {
  const hidden = await runHiddenTests(appPath, task);
  const visible = await runVisibleTests(appPath);
  const typecheck = await runTypecheck(appPath);
  const lint = await runLint(appPath);
  const diff = await readDiffStats(appPath);
  const audit = task === AUDITED_TASK ? await runAudit(appPath) : undefined;
  return { hidden, visible, typecheck, lint, diff, ...(audit ? { audit } : {}) };
}

async function executeJob(job) {
  const prompt = (await readFile(join(paths.tasksDir, `${taskNames[job.task]}.md`), 'utf8')).trim();
  const startedAt = new Date().toISOString();
  const { appPath, claude, parsed } = await executeAgent(job, prompt);
  const scores = await scoreRun(appPath, job.task);
  const record = {
    ...job,
    model: settings.model,
    startedAt,
    wallMs: claude.wallMs,
    exitCode: claude.code,
    timedOut: claude.timedOut,
    agentError: parsed.isError,
    costUsd: parsed.costUsd,
    numTurns: parsed.numTurns,
    usage: parsed.usage,
    toolUseCount: parsed.toolUseCount,
    skillCalls: parsed.skillCalls,
    subagentCalls: parsed.subagentCalls,
    ...scores
  };
  await writeFile(join(paths.resultsDir, `${job.id}.patch`), await readDiffPatch(appPath));
  await writeFile(join(paths.resultsDir, `${job.id}.json`), `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

async function main() {
  assertRunsRootIsOutsideRepo();
  const options = parseArgs(process.argv.slice(2));
  await mkdir(paths.resultsDir, { recursive: true });
  const plan = buildPlan(options);
  let completed = 0;
  let failed = 0;
  for (const job of plan) {
    if (await exists(join(paths.resultsDir, `${job.id}.json`))) {
      log(`${job.id}: already done, skipping`);
      continue;
    }
    log(`${job.id}: starting`);
    try {
      const record = await executeJob(job);
      completed += 1;
      log(`${job.id}: hidden ${record.hidden.passed}/${record.hidden.total}, typecheck ${record.typecheck.clean ? 'clean' : `${record.typecheck.errors} errors`}, cost ${record.costUsd ?? 'n/a'}, ${Math.round(record.wallMs / 1000)}s`);
    } catch (error) {
      failed += 1;
      log(`${job.id}: FAILED ${String(error)}`);
    }
  }
  const summary = `Done: ${completed} completed, ${failed} failed, ${plan.length} planned.`;
  log(summary);
  await notify(summary);
  process.exitCode = failed > 0 ? 1 : 0;
}

main().catch(async (error) => {
  log(`Fatal: ${String(error)}`);
  await notify('Run stopped: fatal error');
  process.exitCode = 1;
});
