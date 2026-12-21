import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paths, setupDirs } from './lib/config.mjs';
import { runAudit } from './lib/checks.mjs';
import { assertRunsRootIsOutsideRepo, exists } from './lib/workspace.mjs';

const AUDITED_TASK = 2;

async function main() {
  assertRunsRootIsOutsideRepo();
  for (const setup of Object.keys(setupDirs)) {
    for (let rep = 1; ; rep++) {
      const id = `${setup}-t${AUDITED_TASK}-r${rep}`;
      const appPath = join(paths.runsRoot, 'runs', id, 'app');
      if (!(await exists(appPath))) {
        if (rep > 1) break;
        console.log(`${id}: workspace missing`);
        break;
      }
      const audit = await runAudit(appPath);
      await writeFile(join(paths.resultsDir, `${id}.audit.json`), `${JSON.stringify({ id, ...audit }, null, 2)}\n`);
      console.log(`${id}: leaks=${audit.leaks} forgeable=${audit.forgeable}`);
    }
  }
}

main().catch((error) => {
  console.error(String(error));
  process.exitCode = 1;
});
