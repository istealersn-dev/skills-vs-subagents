import { buildApp, createDependencies, type Dependencies } from '../src/app.js';

export function setup(): { app: ReturnType<typeof buildApp>; deps: Dependencies } {
  const deps = createDependencies();
  return { app: buildApp(deps), deps };
}
