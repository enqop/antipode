// What somebody has on their screen: a page, drawn from its parts. Whatever it asks
// other computers for is drawn as well, because on a real screen nobody can see it.

import { h, svg } from '../dom.js';

const cut = (text, n) => (text.length > n ? `${text.slice(0, n)}…` : text);
const image = () => svg('svg', { viewBox: '0 0 40 32', 'aria-hidden': 'true' },
  svg('path', { d: 'M2 30V2h36v28zM2 26l11-11 8 8 6-6 11 11', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linejoin': 'round' }), svg('circle', { cx: 28, cy: 10, r: 3, fill: 'currentColor' }));

function part(b) {
  if (b.kind === 'picture') {
    const url = new URL(b.src);
    const what = b.blocked ? 'blocked' : b.foreign ? 'leaves' : 'own';
    return h('figure', { class: what }, image(), h('figcaption',
      h('b', { blocked: 'A picture that was not fetched', leaves: `Her browser asks ${url.hostname}`, own: b.alt || 'A picture' }[what]),
      what === 'own' ? h('span', 'from our own address') : null,
      what === 'blocked' ? h('span', `It would have come from ${url.hostname}. The page does not allow it.`) : null,
      what === 'leaves' ? h('code', cut(decodeURIComponent(url.pathname + url.search), 240)) : null));
  }
  if (b.kind === 'field') return h('.field', { 'data-name': b.name }, b.label);
  if (b.kind === 'button') return h('.push', b.text);
  if (b.kind === 'bubble') return h('.bubble', b.text);
  if (b.kind === 'title') return null;
  return h(/^h/.test(b.kind) ? 'h5' : 'p', { class: b.kind }, b.text);
}

export function screenView(host, report) {
  const all = report.screens ?? [];
  if (!all.length) return host.replaceChildren(h('p.quiet', 'Nobody has opened a page.')), { draw() {} };
  const late = [];
  const rows = all.map((s) => {
    const said = s.said.filter((x) => x.kind !== 'img-src');
    const sheet = h('.sheet', s.blocks.map(part));
    const leak = h('p.leak', h('b', `A script sends what was typed to ${s.sent?.[0]?.to}.`), ' Nothing of this can be seen on the screen.');
    const fields = [...sheet.querySelectorAll('.field')].map((el) => [el, el.textContent]);
    late.push((t) => {
      if (s.sent?.length) leak.hidden = s.sent[0].at > t;
      for (const [el, label] of fields) {
        const v = s.typed && s.typed.at <= t ? s.typed.values[el.dataset.name] : null;
        el.textContent = v ?? label;
        el.classList.toggle('typed', v != null);
      }
    });
    return [h('section.monitor', { 'aria-label': `The screen of ${s.who}` },
      h('header', h('span.address', s.url.replace('https://', '')), h('span', s.who)),
      sheet,
      s.sent?.length ? leak : null,
      said.length ? h('ul.said', said.map((x) => h('li', x.kind === 'error' ? `A script broke: ${x.what}` : `The browser has refused: ${x.what}`))) : null), s.at];
  });
  const empty = h('p.quiet', `${all[0].who} has not opened the page yet.`);
  host.replaceChildren(empty, ...rows.map(([el]) => el));
  return {
    draw(t) {
      late.forEach((f) => f(t));
      let n = 0;
      for (const [el, at] of rows) ((el.hidden = at > t), (n += at <= t));
      empty.hidden = n > 0;
    },
  };
}
