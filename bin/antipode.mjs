#!/usr/bin/env node
import { commands, help, Usage } from '../src/cli/commands.js';

const [name, ...args] = process.argv.slice(2);

if (!name || name === 'open') {
  const { built, serve } = await import('../src/cli/serve.js');
  if (!built()) {
    console.error('The page is not built yet. Run `npm install` once, and then `npm start`.');
    process.exit(1);
  }
  const { url } = await serve().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
  console.log(`Antipode is open: ${url}${args[0] ? `/#${args[0].replace(/^#/, '')}` : ''}`);
} else if (['-h', '--help'].includes(name) || args.includes('--help')) {
  await help([name.replace(/^-+(h|help)$/, '')]);
} else if (commands[name]) {
  try {
    process.exitCode = await commands[name](args);
  } catch (e) {
    if (!(e instanceof Usage)) throw e;
    console.error(e.message);
    process.exitCode = 2;
  }
} else {
  console.error(`There is no command “${name}”.\n`);
  await help();
  process.exitCode = 2;
}
