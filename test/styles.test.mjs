// A class is valid on every page. So the styles of a page must not use a name that a picture of a run has, too.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const ui = new URL('../src/ui/', import.meta.url);
const read = (path) => readFileSync(new URL(path, ui), 'utf8');
/** What src/ui/views calls its parts: h('.told') or h('section.key'). */
const names = new Set(readdirSync(new URL('views/', ui)).flatMap((f) => [...read(`views/${f}`).matchAll(/\bh\('\w*((?:\.[\w-]+)+)'/g)]).flatMap(([, list]) => list.slice(1).split('.')));
/** The race on the first page has a .lane. `.drill .lane` says for itself how it looks. */
const fine = new Set(['lane']);

for (const file of ['map.css', 'pages.css', 'diagram.css']) test(`${file} leaves the pictures of a run alone`, () => {
  const css = read(`styles/${file}`).replace(/\/\*[^]*?\*\//g, '');
  const selectors = [...css.matchAll(/([^{};]+)\{/g)].flatMap(([, list]) => list.split(',')).map((s) => s.trim()).filter((s) => !s.startsWith('@'));
  assert.ok(selectors.length > 20 && names.has('told'), 'nothing was compared');
  const both = selectors.filter((s) => {
    const own = [...s.matchAll(/\.([a-z][\w-]*)/gi)].map(([, name]) => name);
    return own.length && own.every((name) => names.has(name)) && !own.every((name) => fine.has(name));
  });
  assert.deepEqual(both, [], 'src/ui/views uses these names. Begin with a class that only this page has, as in .way .tracks');
});
