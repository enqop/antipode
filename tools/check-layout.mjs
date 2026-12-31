// Opens every page at four widths, opens everything that can be opened, and fails when text is cut off,
// spills out of its box, stands in a column that is too narrow to read, or lies on top of something in a diagram,
// and when a sketch has an arrow without words.
//
//   npm run build && npm run layout            all pages
//   npm run layout -- atlas request            only these
//   CHROME=/path/to/chrome npm run layout      another browser than the installed Chrome

import { chromium } from 'playwright-core';
import { serve } from '../src/cli/serve.js';
import { lessons } from '../src/content/curriculum.js';
import { errors } from '../src/content/errors.js';
import { calls } from '../src/content/shift.js';

const WIDTHS = [390, 820, 1280, 1720];
const PAGES = ['home', 'lessons', 'atlas', 'errors', 'security', 'playground', 'mentor', 'facts', 'errors-530', 'shift', ...calls.map((c) => `shift-${c.id}`), ...errors.map((e) => `errors-${e.id}`), ...lessons.map((l) => l.id)];
const only = process.argv.slice(2);
const pages = only.length ? PAGES.filter((p) => only.includes(p)) : PAGES;

/** Runs in the page. Every sentence that it returns is a problem. */
function look() {
  const problems = new Set();
  const box = (e) => e.getBoundingClientRect();
  const name = (s) => `“${s.trim().replace(/\s+/g, ' ').slice(0, 50)}”`;
  const where = (e) => { const b = e.closest('[id]')?.id; return b && b !== 'main' ? ` (in #${b})` : ''; };
  if (document.documentElement.scrollWidth > innerWidth + 1) problems.add(`the page is ${document.documentElement.scrollWidth} wide, wider than the window`);

  const walk = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (!node.data.trim()) continue;
    const el = node.parentElement;
    // Pictures of text, and text that only a screen reader gets.
    if (el.closest('.room, .sr-only, .sr, .paper-roll, pre, svg, textarea, option, .matrix thead')) continue;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = [...range.getClientRects()].filter((r) => r.width > 1);
    if (!lines.length) continue;
    let hidden = false; // sr-only by a class of its own: one pixel wide
    for (let up = el; up && !hidden; up = up.parentElement) hidden = getComputedStyle(up).position === 'absolute' && box(up).width <= 1;
    if (hidden) continue;
    const [left, right] = [Math.min(...lines.map((r) => r.left)), Math.max(...lines.map((r) => r.right))];
    let scrolls = false;
    for (let up = el; up && up !== document.body; up = up.parentElement) {
      const s = getComputedStyle(up);
      if (s.overflowX === 'auto' || s.overflowX === 'scroll') { scrolls = true; break; }
      if (s.display === 'inline') continue;
      const b = box(up);
      const cuts = s.overflowX === 'hidden' || s.overflowX === 'clip';
      if (cuts && (left < b.left - 1 || right > b.right + 1)) { problems.add(`${name(node.data)} is cut off${where(el)}`); break; }
      if (up.closest('.diagram')) continue;
      if (right > b.right + 2 && b.width > 0) { problems.add(`${name(node.data)} spills out of its box${where(el)}`); break; }
    }
    if (!scrolls && (left < -1 || right > innerWidth + 1)) problems.add(`${name(node.data)} is outside the window${where(el)}`);

    let block = el;
    while (getComputedStyle(block).display === 'inline') block = block.parentElement;
    if (seen.has(block)) continue;
    seen.add(block);
    if (parseFloat(getComputedStyle(block).fontSize) > 40) continue;
    const inline = [...block.childNodes].filter((n) => n.nodeType === 3 || (n.nodeType === 1 && getComputedStyle(n).display.startsWith('inline')));
    const own = inline.map((n) => n.textContent).join('').trim();
    const tops = inline.flatMap((n) => {
      const r = document.createRange();
      r.selectNodeContents(n);
      return [...r.getClientRects()].filter((x) => x.width > 1).map((x) => x.top);
    }).sort((x, y) => x - y);
    const rows = tops.filter((t, i) => !i || t - tops[i - 1] > 7).length;
    if (rows >= 4 && own.length / rows < 14) problems.add(`${name(own)} has ${rows} lines with ${Math.round(own.length / rows)} letters each${where(el)}`);
  }

  for (const card of document.querySelectorAll('[role=region]:has(.diagram)')) {
    const page = card.closest('.page');
    if (page && innerWidth >= 1000 && box(card).width < page.clientWidth * 0.6) problems.add(`the diagram has only ${Math.round((box(card).width / page.clientWidth) * 100)}% of the page${where(card)}`);
  }
  for (const d of document.querySelectorAll('.diagram')) {
    if (!d.checkVisibility()) continue;
    const words = [...d.querySelectorAll('.mark > span')].map((e) => [name(e.textContent), box(e), 'words']);
    const numbers = [...d.querySelectorAll('.mark > b, .mark > em')].map((e) => [`number ${e.textContent || '×'}`, box(e), 'number']);
    const parts = [...d.querySelectorAll('.part')].map((e) => {
      if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) problems.add(`${name(e.textContent)} is too large for its part${where(e)}`);
      return [name(e.textContent), box(e), 'part'];
    });
    const things = [...words, ...numbers, ...parts];
    things.forEach(([a, A, k], i) => things.slice(i + 1).forEach(([b, B, m]) => {
      const [x, y] = [Math.min(A.right, B.right) - Math.max(A.left, B.left), Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top)];
      if (x > 4 && y > 4 && !(k === 'number' && m === 'number' && x < 8)) problems.add(`${a} lies on ${b}${where(d)}`);
    }));
    // A sketch has no list of steps. What an arrow means stands beside it, and not on another one.
    if (d.matches('.small')) d.querySelectorAll('.mark').forEach((mark, i) => {
      const words = mark.querySelector('span');
      if (!words) return problems.add(`arrow ${i + 1} has no words in ${name(d.getAttribute('aria-label'))}`);
      const r = box(words);
      d.querySelectorAll('.arrow path').forEach((arrow, k) => {
        const m = arrow.getScreenCTM();
        for (let at = 0; k !== i && at <= arrow.getTotalLength(); at += 2) {
          const p = arrow.getPointAtLength(at).matrixTransform(m);
          if (p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom) problems.add(`${name(words.textContent)} lies on another arrow in ${name(d.getAttribute('aria-label'))}`);
        }
      });
    });
    for (const arrow of d.querySelectorAll('.arrow path')) {
      const length = arrow.getTotalLength();
      const m = arrow.getScreenCTM();
      let free = 0;
      for (let at = 0; at <= length; at += 2) {
        const p = arrow.getPointAtLength(at).matrixTransform(m);
        if (![...numbers, ...parts].some(([, r]) => p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom)) free += 2;
      }
      if (free < 14) problems.add(`an arrow is hidden behind its numbers${where(d)}`);
    }
  }
  return [...problems];
}

const { server } = await serve(0);
const at = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : { channel: 'chrome' });
let problems = 0;
let looked = 0;

async function check(tab, width, id) {
  const say = async (what) => {
    looked++;
    for (const p of await tab.evaluate(look)) (problems++, console.log(`${id}, ${width} wide${what}: ${p}`));
  };
  await tab.goto(`${at}/#${id}`);
  await tab.locator('main h1, main h2').first().waitFor();
  await tab.waitForTimeout(250);
  // Everything that opens is opened: the entries of the Atlas, and the help of the playground.
  await tab.evaluate(async () => {
    for (const b of document.querySelectorAll('main h3 > button[aria-expanded=false], main h2 > button[aria-expanded=false]')) b.click();
    await new Promise((done) => setTimeout(done, 600));
  });
  await say('');
  // Every way through a diagram, and one of its steps.
  const ways = tab.locator('[role=region]:has(.diagram) [role=group] > button[aria-pressed]');
  const n = id === 'atlas' ? 0 : await ways.count();
  for (let i = 0; i < Math.max(n, 1); i++) {
    if (n) await ways.nth(i).click();
    const steps = tab.locator('.diagram-step');
    if (id === 'atlas' || !(await steps.count())) break;
    await tab.waitForTimeout(60);
    if (i) await say(`, way ${i + 1}`);
    for (let k = 0; k < (await steps.count()); k++) {
      await steps.nth(k).evaluate((b) => b.click());
      await say(`, way ${i + 1}, step ${k + 1}`);
    }
  }
}

try {
  const work = WIDTHS.flatMap((width) => pages.map((id) => [width, id]));
  await Promise.all(Array.from({ length: Number(process.env.TABS ?? 6) }, async () => {
    const context = await browser.newContext({ reducedMotion: 'reduce', colorScheme: 'dark' });
    const tab = await context.newPage();
    tab.on('pageerror', (e) => (problems++, console.log(`an error in the page: ${e.message}`)));
    for (let job = work.shift(); job; job = work.shift()) {
      await tab.setViewportSize({ width: job[0], height: 900 });
      await check(tab, ...job);
    }
  }));
} finally {
  await browser.close();
  server.close();
}
console.log(problems ? `${problems} problems.` : `Looked ${looked} times at ${pages.length} pages. Nothing is cut off, squeezed or covered.`);
process.exit(problems ? 1 : 0);
