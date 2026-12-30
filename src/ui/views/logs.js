// What the developer sees: requests, answers, headers, and console.log.

import { h, time } from '../dom.js';
import { caller, whoOf } from './common.js';

const USEFUL = /^(cache-control|cf-cache-status|age|content-type|location|etag|retry-after|cf-ray|x-|set-cookie|cf-mitigated|server)/;

export function logsView(host, report) {
  const whole = [...report.visits, ...report.jobs.filter((j) => j.kind !== 'message')];
  const missing = whole.filter((v) => v.kept === false).length;
  const all = whole.filter((v) => v.kept !== false).sort((a, b) => (a.end ?? 0) - (b.end ?? 0));
  const rows = all.slice(0, 60).map((v) => {
    const visit = v.kind === 'visit';
    const bad = v.failed || v.status >= 400;
    const head = visit
      ? [h('span.when', time(v.start) || '0 ms'), h('b', `${v.method} ${v.path}`), h('span', { class: bad ? 'badtext' : 'oktext' }, v.failed ?? String(v.status)), h('span.quiet', `${caller(v)}, ${whoOf(v).short}, ${time(v.ms)}`)]
      : [h('span.when', time(v.start) || '0 ms'), h('b', v.label ?? v.kind), h('span.quiet', time((v.end ?? v.start) - v.start))];
    const el = h('details.log', { open: all.length === 1 },
      h('summary', head),
      visit && v.headers ? h('dl.heads', Object.entries(v.headers).filter(([k]) => USEFUL.test(k)).map(([k, x]) => [h('dt', k), h('dd', x)])) : null,
      visit && v.body ? h('pre.body', v.body.length > 700 ? `${v.body.slice(0, 700)}…` : v.body) : null,
      v.error ? h('p.badtext.small', `${v.error.code ? `Error ${v.error.code}: ` : ''}${v.error.message}${v.error.line ? ` (line ${v.error.line})` : ''}`) : null);
    const lines = (v.logs ?? []).slice(0, 12).map((l) => h('.console', { class: l.level }, h('span', '›'), l.text));
    return [h('.logline', el, lines), v.end ?? v.start];
  });
  host.replaceChildren(h('.logs', rows.map(([el]) => el), all.length > 60 ? h('p.quiet.small', `The first 60 of ${all.length}.`) : '',
    missing ? h('p.quiet.small', `${missing} more requests were answered, but nobody wrote them down.`) : ''));
  return { draw: (t) => rows.forEach(([el, at]) => el.classList.toggle('off', at > t)) };
}
