// One visit, piece by piece: where did the time go?

import { h, time } from '../dom.js';
import { caller, whoOf, nameOf } from './common.js';

const KIND = {
  dns: ['far', 'asking for the address'], connect: ['far', 'travelling'], tls: ['far', 'travelling'], hop: ['far', 'travelling'], fetch: ['far', 'travelling'],
  cpu: ['code', 'computing'], origin: ['work', 'the server works'], cache: ['near', 'looking in the cache'], wait: ['wait', 'waiting'], start: ['wait', 'starting'], login: ['wait', 'waiting'], challenge: ['wait', 'waiting'],
};
const kindOf = (k) => KIND[k] ?? ['store', 'asking for data'];

export function journeyView(host, report, { focus } = {}) {
  const all = [...report.visits, ...report.jobs.filter((j) => j.kind !== 'message' && j.spans.length)];
  if (!all.length) return { draw() {} };
  const one = [];
  const seen = new Set();
  for (const v of all) {
    const key = v.kind === 'visit' ? `${caller(v)} ${v.method} ${v.path}` : v.label ?? v.kind;
    if (seen.has(key) && all.length > 12) continue;
    seen.add(key);
    one.push(v);
    if (one.length >= 24) break;
  }
  let pick = all.find((v) => v.id === focus && v.kind === 'visit') ?? one.reduce((a, b) => ((b.ms ?? 0) > (a.ms ?? 0) ? b : a));
  if (!one.includes(pick)) one.unshift(pick);
  const list = h('.chips', { role: 'group', 'aria-label': 'Whose visit?' });
  const chart = h('.fall');
  const note = h('p.quiet.small');
  host.replaceChildren(one.length > 1 ? list : '', chart, note);
  let bars = [];
  let last = Infinity;

  const labelOf = (v) => (v.kind === 'visit' ? caller(v) : v.label ?? v.kind);
  const show = (v) => {
    pick = v;
    list.replaceChildren(...one.map((x) => h('button.chip', { type: 'button', 'aria-pressed': String(x === v), onclick: () => (show(x), draw(last)) },
      labelOf(x), h('small', ` ${x.failed && !x.ms ? 'failed' : time((x.end ?? x.start) - x.start)}`))));
    const spans = v.spans.filter((s) => s.end != null && (s.end - s.start >= 0.05 || s.failed || s.kind === 'cache')).sort((a, b) => a.start - b.start || b.end - a.end);
    const end = Math.max(v.end ?? 0, ...spans.map((s) => s.end));
    const total = Math.max(1, end - v.start);
    bars = [];
    const used = new Set();
    // Six reads in a row are six reads: fold them.
    const rows = [];
    for (const s of spans) {
      const before = rows.at(-1);
      if (before && spans.length > 14 && before.name === s.name && before.list.at(-1).end <= s.start + 2) before.list.push(s);
      else rows.push({ name: s.name, list: [s] });
    }
    chart.replaceChildren(...rows.map(({ name, list: group }) => {
      const s = group[0];
      const [tone, word] = kindOf(s.kind);
      used.add(tone);
      const ms = group.reduce((n, x) => n + x.end - x.start, 0);
      const track = h('.track');
      for (const x of group) {
        const bar = h('span.bar', { class: x.failed ? 'bad' : tone, style: { left: `${((x.start - v.start) / total) * 100}%`, width: `${Math.max(0.6, ((x.end - x.start) / total) * 100)}%` } });
        bars.push([bar, x]);
        track.append(bar);
      }
      const where = s.to && s.to !== s.at ? `${nameOf(s.at)} → ${nameOf(s.to)}` : s.at ? `in ${nameOf(s.at)}`.replace('in the mountain', 'on the mountain') : word;
      return h('.fallrow', h('.what', h('span', `${s.kind === 'worker' ? 'Worker ' : ''}${name}${group.length > 1 ? ` × ${group.length}` : ''}`), h('small', s.failed ? `${where}, ${s.failed}` : s.note ? `${where}, ${s.note}` : where)), track, h('.howlong', time(ms)));
    }));
    note.textContent = v.kind === 'visit'
      ? v.failed ? `It ended without an answer: ${v.failed}.` : `${time(end - v.start)} in all. Answered by ${whoOf(v).word}${v.status !== 200 ? ` with status ${v.status}` : ''}.`
      : `${time(end - v.start)} in all.`;
    note.hidden = false;
  };
  const draw = (t) => {
    last = t;
    // The bars grow against the clock of the visit that is shown.
    for (const [bar, s] of bars) {
      const f = !Number.isFinite(t) ? 1 : t <= s.start ? 0 : t >= s.end ? 1 : (t - s.start) / (s.end - s.start);
      bar.style.scale = `${f} 1`;
    }
  };
  show(pick);
  return { draw };
}
