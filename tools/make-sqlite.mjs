// Turns sql.js (SQLite compiled for the web, MIT licence) into a module that takes
// its clock and its randomness from us, so that a database in the simulation
// lives in simulated time and every run gives the same answer.
//
//   npm install sql.js@1.17.0 --prefix /tmp/sqlite
//   node tools/make-sqlite.mjs /tmp/sqlite/node_modules/sql.js
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const from = process.argv[2];
const { version } = JSON.parse(readFileSync(`${from}/package.json`, 'utf8'));
const code = readFileSync(`${from}/dist/sql-wasm.js`, 'utf8');
writeFileSync(
  new URL('../vendor/sqlite.js', import.meta.url),
  `// sql.js ${version}, https://github.com/sql-js/sql.js, MIT licence (vendor/sqlite.LICENSE).
// Wrapped by tools/make-sqlite.mjs. Do not edit.
export default function (Date, crypto, globalThis = {}, module, exports, define) {
${code}
return initSqlJs;
}
`,
);
copyFileSync(`${from}/dist/sql-wasm.wasm`, new URL('../vendor/sqlite.wasm', import.meta.url));
copyFileSync(`${from}/LICENSE`, new URL('../vendor/sqlite.LICENSE', import.meta.url));
