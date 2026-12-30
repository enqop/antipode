// What a database looks at to answer one question. Every square is a row.

import { h } from '../dom.js';

export function rowsView(host, report, { rows = 400 } = {}) {
  const queries = [];
  for (const v of [...report.visits, ...report.jobs]) for (const s of v.spans) for (const q of s.queries ?? []) if (q.plan?.length || q.read) queries.push({ ...q, start: s.start, end: s.end });
  if (!queries.length) return host.replaceChildren(h('p.quiet', 'No query was made.')), { draw() {} };
  const seen = new Map();
  for (const q of queries) if (!seen.has(q.sql)) seen.set(q.sql, q);
  const list = [...seen.values()].slice(0, 3);
  const cells = [];
  host.replaceChildren(...list.map((q) => {
    const total = Math.max(rows, q.read);
    const shown = Math.min(400, total);
    const per = total / shown;
    const lit = Math.max(q.read ? 1 : 0, Math.round(q.read / per));
    // An index jumps to its rows. A scan starts at the first and does not stop.
    const jump = lit < shown * 0.6;
    const grid = h('.rowgrid', { role: 'img', 'aria-label': `${q.read.toLocaleString('en')} of about ${total.toLocaleString('en')} rows were read, ${q.returned} were returned.` });
    for (let i = 0; i < shown; i++) grid.append(h('i'));
    const order = [];
    for (let k = 0; k < Math.min(lit, shown); k++) order.push(jump ? (k * 37 + 113) % shown : k);
    order.forEach((i, k) => cells.push([grid.children[i], q, k / Math.max(1, order.length)]));
    return h('.query', h('code.sql', q.sql), grid, h('p.small', h('strong', `${q.read.toLocaleString('en')} rows read`), `, ${q.returned.toLocaleString('en')} returned${q.written ? `, ${q.written} written` : ''}. `, h('span.quiet', [q.plan].flat().map((p) => (p?.how === 'scan' ? 'It looked at the whole table.' : p?.how ? `It used the index ${p.index ?? ''}.`.replace(' .', '.') : '')).filter(Boolean).join(' '))));
  }));
  return { draw: (t) => cells.forEach(([el, q, f]) => el.classList.toggle('on', t >= q.start + (q.end - q.start) * f)) };
}
