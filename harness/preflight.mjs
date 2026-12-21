import { hiddenTestTotals, paths, settings, taskNames } from './lib/config.mjs';
import { runCommand } from './lib/shell.mjs';
import { assertRunsRootIsOutsideRepo, createRunWorkspace } from './lib/workspace.mjs';
import { parseTranscript, runClaude } from './lib/claude.mjs';
import { runHiddenTests } from './lib/checks.mjs';

const canaryPrompt =
  'List the names of every skill and subagent available to you in this project, and any CLAUDE.md instruction files you can see. Reply with names only, comma separated, or NONE if there are none. Do not use any tools.';
const failures = [];

function check(label, passed, detail = '') {
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${label}${detail ? `: ${detail}` : ''}`);
  if (!passed) failures.push(label);
}

async function checkHiddenTests() {
  const { appPath } = await createRunWorkspace('preflight-hidden', 'A');
  for (const task of Object.keys(taskNames)) {
    const result = await runHiddenTests(appPath, task);
    check(`hidden tests task ${task} total matches`, result.reportedTotal === hiddenTestTotals[task], `reported ${result.reportedTotal}, expected ${hiddenTestTotals[task]}`);
    check(`hidden tests task ${task} fail on untouched app`, result.passed < result.total, `${result.passed}/${result.total} pass`);
  }
}

async function checkClaudeBinary() {
  const result = await runCommand(settings.claudeBin, ['--version']);
  check('claude binary runs', result.code === 0, result.stdout.trim());
}

async function runCanary(setup) {
  const { appPath } = await createRunWorkspace(`preflight-canary-${setup}`, setup);
  const run = await runClaude(appPath, canaryPrompt, 3 * 60_000);
  const parsed = parseTranscript(run.stdout);
  console.log(`      ${setup} canary answer: ${parsed.resultText.trim() || '(empty)'}`);
  return parsed.resultText.toLowerCase();
}

async function checkIsolation() {
  const names = ['production-endpoint', 'implementer', 'reviewer', 'test-writer'];
  const plain = await runCanary('A');
  check('setup A sees none of the experiment setups', names.every((name) => !plain.includes(name)));
  const skill = await runCanary('C');
  check('setup C sees the production-endpoint skill', skill.includes('production-endpoint'));
  const agents = await runCanary('D');
  check('setup D sees all three subagents', ['implementer', 'reviewer', 'test-writer'].every((name) => agents.includes(name)));
  console.log('      Read the three answers above: anything beyond the expected names is leaking in from your own ~/.claude setup. Fix isolation before running.');
}

async function main() {
  assertRunsRootIsOutsideRepo();
  console.log(`runs root: ${paths.runsRoot}\nmodel: ${settings.model}\n`);
  await checkHiddenTests();
  await checkClaudeBinary();
  await checkIsolation();
  console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nAll preflight checks passed');
  process.exitCode = failures.length ? 1 : 0;
}

main();
