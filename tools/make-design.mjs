/* Makes css/system.css: the design system (SYSTEM, below), as plain CSS for this site.
 *
 * It is made for React and Tailwind. This site has no build step, so it takes the parts that do not need them:
 * the tokens, our own theme, and the rules that mark what is current and what can be pressed. They come from the
 * package word for word. HERE below says which of our elements get which rule.
 *
 *   git clone https://github.com/enqop/livery && cd livery && bun install && bun run build
 *   node tools/make-design.mjs <that folder>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const from = resolve(process.argv[2] ?? '../livery');
const { createTheme, checkTheme, readTokens, recipes } = await import(pathToFileURL(join(from, 'dist/theme/index.js')));
const { version } = JSON.parse(readFileSync(join(from, 'package.json')));
const read = (name) => readFileSync(join(from, 'src/styles', name), 'utf8');

/** What the design system is called, and where it lives. Change it here if that changes. */
const SYSTEM = 'Livery';
const HOME = 'https://github.com/enqop/livery';

/** Our theme: the blue of the hour after sunset, and the amber of a lantern for "you are here". */
export const THEME = {
  ...recipes.dusk,
  name: 'antipode',
  signal: '#ffb443',
  primary: '#3347c4',
  code: '"Atkinson Mono", ui-monospace, Menlo, monospace',
};

/** Rule of the design system → our elements. */
const HERE = {
  'hold-list': ['.top nav', '.tabs', '.seg:not(.sorting *)', '.begin'],
  hold: ['.top nav a[aria-current]', ".tabs button[aria-selected='true']", ".seg:not(.sorting *) button:is([aria-pressed='true'], [aria-checked='true'])", ".chip[aria-pressed='true']"],
  pressable: ['.btn', '.icon', '.chip', '.option', '.switch', '.card', '.place', '.pool button', '.moves button'],
  surface: ['.glass', '.editor', '.code', '.screen', '.monitor', '.machine', '.letter', '.sorting li', '.note', '.reading'],
  link: ['a'],
  'type-title': ['h1', '.home h2'],
  'type-heading': ['h2'],
  'type-subheading': ['h3', '.brand'],
  'type-figure': ['.num dd'],
  'type-label': ['.btn'],
  enter: ['.step'],
};

/** The block that starts at the first { after `at`. */
function block(css, at) {
  const start = css.indexOf('{', at);
  let deep = 0;
  for (let i = start; i < css.length; i++) {
    if (css[i] === '{') deep++;
    if (css[i] === '}' && !--deep) return css.slice(start, i + 1);
  }
  throw new Error('A block without an end');
}

const utilities = read('utilities.css') + read('motion.css');
const tab = (css) => css.replace(/^(?=.)/gm, '  ');
const is = (list) => (list.length === 1 ? list[0] : `:is(${list.join(', ')})`);
const listIs = is(HERE['hold-list']);
const rules = Object.entries(HERE).map(([name, where]) => {
  const at = name === 'hold-list' ? utilities.indexOf('\n.hold-list {') : utilities.indexOf(`@utility ${name} {`);
  if (at < 0) throw new Error(`${SYSTEM} ${version} has no rule called ${name}`);
  return `/* ${name} */\n${is(where)} ${block(utilities, at).replaceAll('.hold-list &', `${listIs} &`)}`;
});
const enter = utilities.indexOf('@keyframes enter {');
rules.push(`@keyframes enter ${block(utilities, enter)}`);

const made = createTheme(THEME);
const wrong = checkTheme(readTokens(made, (s) => s.includes('antipode')), readTokens(read('tokens.css'), (s) => s.includes(':root')));
if (wrong.length) throw new Error(`The theme can't be read: ${JSON.stringify(wrong)}`);
const theme = made.replace(/^@import .*\n/gm, '').replace(/\[data-theme="antipode"\]/, ':root').trim();

writeFileSync(new URL('../css/system.css', import.meta.url), `/* ${SYSTEM} ${version}, ${HOME}
 * MIT License, Copyright (c) 2026 Enrique Ortega
 * Made by tools/make-design.mjs. Change it there. */
@layer theme, base, system;

${read('tokens.css').trim()}

/* The Antipode theme */
@layer theme {
${tab(theme)}
}

${read('base.css').trim()}

@layer system {
${tab(rules.join('\n\n'))}
}
`);
console.log(`css/system.css, from ${SYSTEM} ${version}. Every pair of colors in the theme can be read.`);
