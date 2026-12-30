// One visit, piece by piece: where did the time go?

import { h, time } from '../dom.js';
import { choice } from './island';
import { caller, whoOf, nameOf } from './common.js';

const KIND = {
  dns: ['far', 'asking for the address'], connect: ['far', 'travelling'], tls: ['far', 'travelling'], hop: ['far', 'travelling'], fetch: ['far', 'travelling'],
  cpu: ['code', 'computing'], origin: ['work', 'the server works'], cache: ['near', 'looking in the cache'], wait: ['wait', 'waiting'], start: ['wait', 'starting'], login: ['wait', 'waiting'], challenge: ['wait', 'waiting'],
};
const kindOf = (k) => KIND[k] ?? ['store', 'asking for data'];

/** Where a list begins to repeat itself: from which line, how many lines one round has, and how many rounds. */
function circle(names) {
  let best = [0, 0, 0];
  for (let from = 0; from < Math.min(8, names.length); from++) {
    for (let size = 2; size <= 6; size++) {
      let n = 1;
      while (names.slice(from, from + size).every((x, i) => x === names[from + n * size + i])) n++;
      if (n > 3 && n * size > best[1] * best[2]) best = [from, size, n];
    }
  }
  return best;
}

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
  const chart = h('.fall');
  const note = h('p.quiet.small');
  const wordsOf = (v) => `${v.kind === 'visit' ? caller(v) : v.label ?? v.kind}, ${v.failed && !v.ms ? 'failed' : time((v.end ?? v.start) - v.start)}`;
  const list = one.length > 1 ? choice('Whose visit?', one.map((v, i) => ({ value: String(i), label: wordsOf(v) })), String(one.indexOf(pick)), (i) => (show(one[i]), draw(last))) : null;
  host.replaceChildren(list?.el ?? '', chart, note);
  let bars = [];
  let last = Infinity;

  const show = (v) => {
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
    // Going in circles: the same few lines again and again. Two rounds are enough to see it.
    const [from, size, rounds] = circle(rows.map((r) => r.name));
    const left = rounds > 3 ? rounds - 2 : 0;
    const shown = left ? [...rows.slice(0, from + 2 * size), { left }, ...rows.slice(from + rounds * size)] : rows;
    chart.replaceChildren(...shown.map(({ name, list: group, left }) => {
      if (left) return h('p.quiet', `… and ${left} more rounds, all the same.`);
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
  return { draw, close: () => list?.close() };
}
