// Are the facts still true? Looks up every quote in Cloudflare's documentation.
//
//   node tools/check-facts.mjs                      reads the pages from GitHub
//   node tools/check-facts.mjs ../cloudflare-docs   reads a copy on this computer
//   node tools/check-facts.mjs --json
//
// Exit code 1 means that some page no longer says what we say it does.

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { facts, link } from '../facts/facts.js';

const args = process.argv.slice(2);
const json = args.includes('--json');
const folder = args.find((a) => !a.startsWith('--'));
const REMOTE = 'https://raw.githubusercontent.com/cloudflare/cloudflare-docs/production/src/content/';

const pages = new Map();
async function page(path) {
  if (folder) return readFile(join(folder, 'src/content', path), 'utf8').catch(() => null);
  const r = await fetch(REMOTE + path);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${path}. Try again later.`);
  return r.text();
}
const read = (f) => {
  const options = f.file ? [f.file] : [`docs/${f.page}.mdx`, `docs/${f.page}/index.mdx`];
  const key = options[0];
  if (!pages.has(key)) {
    pages.set(key, (async () => {
      for (const o of options) {
        const text = await page(o);
        if (text != null) return flat(text);
      }
      return null;
    })());
  }
  return pages.get(key);
};
const flat = (s) => s.replace(/\s+/g, ' ');

const gone = [];
let good = 0;
await Promise.all(
  Object.entries(facts).map(async ([id, f]) => {
    const text = await read(f);
    if (text == null) gone.push({ id, say: f.say, why: 'the page is gone', page: link(f) });
    else if (!text.includes(flat(f.q))) gone.push({ id, say: f.say, why: 'the page no longer says this', quote: f.q, page: link(f) });
    else good++;
  }),
);

if (json) console.log(JSON.stringify({ good, gone }, null, 2));
else {
  console.log(`${good} of ${good + gone.length} facts are still on Cloudflare's own pages.`);
  for (const g of gone) console.log(`\n${g.id}: ${g.why}\n  we say   ${g.say}${g.quote ? `\n  they said ${g.quote}` : ''}\n  look at  ${g.page}`);
}
process.exitCode = gone.length ? 1 : 0;
