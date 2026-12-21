import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paths, setupDirs, taskNames } from './lib/config.mjs';

const mean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
const fixed = (value, digits = 2) => (value === null ? 'n/a' : value.toFixed(digits));
const percent = (part, whole) => (whole === 0 ? 'n/a' : `${Math.round((part / whole) * 100)}%`);

async function loadResults() {
  const files = (await readdir(paths.resultsDir)).filter((name) => name.endsWith('.json'));
  return Promise.all(files.map(async (name) => JSON.parse(await readFile(join(paths.resultsDir, name), 'utf8'))));
}

function setupRow(setup, runs) {
  const hiddenPassed = runs.reduce((sum, run) => sum + run.hidden.passed, 0);
  const hiddenTotal = runs.reduce((sum, run) => sum + run.hidden.total, 0);
  const costs = runs.map((run) => run.costUsd).filter((value) => value !== null);
  return [
    `${setup} ${setupDirs[setup].slice(2)}`,
    runs.length,
    percent(hiddenPassed, hiddenTotal),
    percent(runs.filter((run) => run.typecheck.clean).length, runs.length),
    percent(runs.filter((run) => run.lint.clean).length, runs.length),
    fixed(mean(costs)),
    fixed(mean(runs.map((run) => run.wallMs / 60000)), 1),
    fixed(mean(runs.map((run) => run.numTurns ?? 0)), 1),
    percent(runs.filter((run) => run.skillCalls.length > 0).length, runs.length),
    percent(runs.filter((run) => run.subagentCalls.length > 0).length, runs.length)
  ];
}

function table(header, rows) {
  return [header, header.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n');
}

function matrix(results, setups) {
  const rows = Object.keys(taskNames).map((task) => [
    taskNames[task],
    ...setups.map((setup) => {
      const runs = results.filter((run) => run.setup === setup && run.task === Number(task));
      return runs.length ? runs.map((run) => `${run.hidden.passed}/${run.hidden.total}`).join(', ') : '-';
    })
  ]);
  return table(['Task', ...setups], rows);
}

const AUDITED_TASK = 2;

function auditTable(results, setups) {
  const rows = setups.map((setup) => {
    const runs = results.filter((run) => run.setup === setup && run.task === AUDITED_TASK && run.audit);
    const clean = runs.filter((run) => !run.audit.leaks && !run.audit.forgeable).length;
    return [setup, `${clean}/${runs.length}`];
  });
  return table(['Setup', 'Task 2 clean cursor (audit v2)'], rows);
}

async function main() {
  const results = await loadResults();
  const setups = Object.keys(setupDirs).filter((setup) => results.some((run) => run.setup === setup));
  const header = ['Setup', 'Runs', 'Hidden tests', 'Typecheck clean', 'Lint clean', 'Avg cost USD', 'Avg minutes', 'Avg turns', 'Skill used', 'Subagent used'];
  const rows = setups.map((setup) => setupRow(setup, results.filter((run) => run.setup === setup)));
  const output = `# Scoreboard\n\n${table(header, rows)}\n\n## Hidden tests passed per task\n\n${matrix(results, setups)}\n\n## Audit (task 2, audit v2)\n\n${auditTable(results, setups)}\n`;
  await writeFile(join(paths.resultsDir, 'scoreboard.md'), output);
  console.log(output);
}

main();
