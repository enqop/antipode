// The results as text for a terminal: short lines, the important things first.

import { time, many } from '../ui/dom.js';
import { whoOf, nameOf, caller } from '../ui/views/common.js';
import { dollars } from '../sim/bill.js';
import { fact, link } from '../../facts/facts.js';

const color = (n) => (s) => (process.stdout.isTTY && !process.env.NO_COLOR ? `\x1b[${n}m${s}\x1b[0m` : s);
export const bold = color(1);
export const dim = color(2);
export const red = color(31);
export const green = color(32);

export const pad = (s, n) => String(s).padEnd(n);
const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
export const table = (rows, gap = 2) => {
  const w = [];
  for (const r of rows) r.forEach((c, i) => (w[i] = Math.max(w[i] ?? 0, String(c).length)));
  return rows.map((r) => `  ${r.map((c, i) => (i === r.length - 1 ? c : pad(c, w[i] + gap))).join('')}`.trimEnd());
};
const list = table;

/**
 * Break lines that are wider than the window, at a space. What comes after stands
 * under the text it belongs to: under the last column of a table, or behind the "- ".
 */
export function wrap(text, width = 80) {
  const wide = (s) => s.replace(COLORS, '').length;
  return text.split('\n').flatMap((line) => {
    if (width < 30 || wide(line) <= width) return [line];
    const bare = line.replace(COLORS, '');
    let indent = /^\s*(?:[-#] )?/.exec(bare)[0].length;
    for (const m of bare.matchAll(/\S {2,}(?=\S)/g)) if (m.index + m[0].length <= width * 0.6) indent = m.index + m[0].length;
    const out = [];
    let now = '';
    for (const part of line.split(/(?<=\S) (?=\S)/)) {
      if (now && wide(now) + 1 + wide(part) > width) {
        out.push(now);
        now = ' '.repeat(indent) + part;
      } else now += now ? ` ${part}` : part;
    }
    return [...out, now];
  }).join('\n');
}
const COLORS = /\x1b\[\d+m/g;

/** Markdown from the lessons, without the marks that only a page needs. */
export const plain = (s) => s
  .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2').replace(/\[\[([^\]]+)\]\]/g, '$1')
  .replace(/ ?\[\^([\w.-]+)\]/g, '').replace(/\[([^\]]+)\]\(#([\w-]+)\)/g, '$1 (antipode lesson $2)').replace(/\*\*([^*]+)\*\*/g, (_, t) => bold(t));

const when = (ms) => (ms < 60_000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.floor(ms / 60_000)}:${String(Math.floor((ms % 60_000) / 1000)).padStart(2, '0')}`);
export const mistake = (m) => `${m.file ? `${m.file}${m.line ? `:${m.line}` : ''}  ` : ''}${m.message}`;

/** Where the time of one visit went. */
export function journey(v) {
  const spans = v.spans.filter((s) => s.end != null && (s.end - s.start >= 0.5 || s.failed)).sort((a, b) => a.start - b.start || b.end - a.end);
  const rows = [];
  for (const s of spans) {
    const before = rows.at(-1);
    if (before && before.name === s.name && before.kind === s.kind) (before.n++, (before.ms += s.end - s.start));
    else rows.push({ name: s.name, kind: s.kind, n: 1, ms: s.end - s.start, s });
  }
  return list(rows.map(({ name, kind, n, ms, s }) => [`+${time(s.start - v.start)}`, time(ms), `${kind === 'worker' ? 'Worker ' : ''}${cut(name, 60)}${n > 1 ? ` × ${n}` : ''}`,
    dim([s.to && nameOf(s.to) !== nameOf(s.at) ? `${nameOf(s.at)} to ${nameOf(s.to)}` : s.at ? nameOf(s.at) : '', s.failed ?? s.note].filter(Boolean).join(', '))]));
}

const label = (v) => `${v.method} ${cut(v.path, 34)}`;

export function night(r, { all = false, logs = 12 } = {}) {
  const { report } = r;
  const out = [];
  const say = (...lines) => out.push(...lines);
  say(bold(`${r.name}: ${report.visits.length} ${report.visits.length === 1 ? 'visit' : 'visits'} in ${time(Math.max(...report.visits.map((v) => v.end ?? v.start), 0))}, on the simulated planet`), '');
  say(...list(r.read), '');
  if (r.after) say(...plain(r.after).split('\n').map((l) => `  ${l}`), '');

  const visits = [...report.visits].sort((a, b) => a.start - b.start);
  const shown = all || visits.length <= 24 ? visits : visits.slice(0, 16);
  say(bold('Who came'));
  say(...list(shown.map((v) => [when(v.start), `${v.who ?? 'somebody'} in ${nameOf(v.from)}`, label(v), v.failed ? 'no answer' : v.status, time(v.ms), v.failed ?? `${whoOf(v).word}${v.colo ? ` (${v.colo})` : ''}${v.error?.message ? `: ${cut(v.error.message, 70)}` : ''}`])));
  if (shown.length < visits.length) {
    const rest = new Map();
    for (const v of visits.slice(shown.length)) {
      const k = `${label(v)}  ${v.failed ? 'no answer' : v.status}, ${v.failed ?? whoOf(v).word}`;
      rest.set(k, (rest.get(k) ?? 0) + 1);
    }
    say(`  and ${visits.length - shown.length} more. All of them: --all`, ...[...rest].slice(0, 8).map(([k, n]) => `    ${n} × ${k}`));
  }
  say('');

  const events = report.events.filter((e) => e.kind === 'note' || e.kind === 'purge');
  if (events.length) say(bold('What happened to the world'), ...list(events.map((e) => [when(e.at), e.text ?? `Purged: ${e.what}`])), '');
  if (report.jobs.length) {
    const jobs = report.jobs.slice(0, all ? undefined : 10);
    say(bold('Work without a visitor'), ...list(jobs.map((j) => [when(j.start), j.label ?? j.kind, time((j.end ?? j.start) - j.start), j.error?.message ?? ''])));
    if (jobs.length < report.jobs.length) say(`  and ${report.jobs.length - jobs.length} more`);
    say('');
  }

  const slow = visits.filter((v) => v.spans.length).reduce((a, b) => ((b.ms ?? 0) > (a?.ms ?? -1) ? b : a), null);
  if (slow) say(bold(`Where the time went, for the slowest: ${caller(slow)}, ${slow.method} ${slow.path}, ${time(slow.ms)}`), ...journey(slow), '');

  const queries = new Map();
  for (const t of [...report.visits, ...report.jobs]) for (const s of t.spans) for (const q of s.queries ?? []) {
    const k = queries.get(q.sql) ?? { n: 0, read: 0, plan: q.plan };
    queries.set(q.sql, { ...k, n: k.n + 1, read: k.read + q.read });
  }
  if (queries.size) say(bold('Questions to the database'), ...list([...queries].sort((a, b) => b[1].read - a[1].read).slice(0, 8).map(([sql, q]) => [`${many(q.read)} rows`, `${q.n} ×`, cut(sql, 90), dim([q.plan].flat().filter(Boolean).map((x) => x.text ?? x.detail ?? x).join('; '))])), '');

  const lines = [...report.visits, ...report.jobs].flatMap((t) => t.logs.map((l) => ({ ...l, of: t.path ?? t.label ?? t.kind }))).sort((a, b) => a.at - b.at);
  if (lines.length) {
    say(bold('Logs'), ...lines.slice(0, all ? undefined : logs).map((l) => `  ${when(l.at)}  ${l.level === 'error' ? red('error') : l.level}  ${cut(String(l.text), 160)}  ${dim(l.of)}`));
    if (!all && lines.length > logs) say(`  and ${lines.length - logs} more`);
    say('');
  }
  if (report.bill.lines.length) {
    say(bold(`The bill${report.bill.times > 1 ? ' for a month like this' : ' if this were the whole month'}: ${dollars(report.bill.total)}`), ...money(report.bill), '');
  }
  say(...notes(r.notes));
  return out.join('\n');
}

export const notes = (all) => (all.length ? [bold('What to know about this result'), ...all.map((n) => `  ${n}`), '  How real is it? antipode help honest', ''] : ['  How real is it? antipode help honest', '']);

export function money(b) {
  const rows = [];
  if (b.base) rows.push(['The paid plan', '', dollars(b.base)]);
  for (const l of b.lines) rows.push([l.name, `${many(l.used)}${l.unit ? ` ${l.unit}` : ''}${l.free ? '' : l.included ? `, ${many(l.included)} included` : ''}`, l.free ? 'free' : `${dollars(l.cost)}${l.price ? dim(`  at $${l.price} for ${many(l.per)}`) : ''}`]);
  return list(rows);
}

const KIND = { loot: red('TAKES'), door: red('OPEN'), clue: 'LEARNS', wall: green('STOPPED'), nothing: dim('NOTHING') };
export function notebook(r) {
  const s = r.report.stranger;
  const out = [bold(`The stranger was at ${r.name}. ${s.asked} requests, and it saw nothing but the answers.`), ''];
  for (const n of s.notebook) out.push(`  ${pad(when(n.at), 7)}${KIND[n.kind]}  ${bold(n.did)}`, `         saw: ${n.saw}`, `         thinks: ${n.so}`, '');
  const doors = s.houses.flatMap((h) => h.doors.filter((d) => d.state !== 'public').map((d) => [d.state, `${h.host}${d.path}`, d.moves.at(-1).note ?? '']));
  if (doors.length) out.push(bold('Doors it knows now'), ...list(doors), '');
  const { people, records, keys } = s.loot;
  out.push(people + records + keys ? red(`It took ${[people && `${people} ${people === 1 ? 'person' : 'people'}`, records && `${records} records`, keys && `${keys} keys`].filter(Boolean).join(', ')}.`) : 'It took nothing.',
    'This visitor follows a few plain rules. A real one reads your code if it is public, knows more tricks, and has more time. So an open door here is a finding, and silence is no proof.', '');
  out.push(...notes(r.notes));
  return out.join('\n');
}

/** Small enough to read for a program, with everything that one needs to argue. */
export const data = (r, all) => (all ? { ...r } : {
  ok: r.ok, name: r.name, night: r.night, read: Object.fromEntries(r.read), after: r.after, notes: r.notes,
  visits: r.report.visits.map((v) => ({ at: Math.round(v.start), who: v.who, from: v.from, method: v.method, host: v.host, path: v.path, status: v.status, failed: v.failed, ms: Math.round(v.ms), by: v.by, colo: v.colo, cache: v.cache, error: v.error?.message, body: v.body?.slice?.(0, 300), logs: v.logs.map((l) => l.text), spans: v.spans.filter((s) => s.end - s.start >= 0.5).map((s) => ({ kind: s.kind, name: s.name, ms: +(s.end - s.start).toFixed(1), at: s.at, to: s.to, note: s.failed ?? s.note })) })),
  jobs: r.report.jobs.map((j) => ({ at: Math.round(j.start), kind: j.kind, label: j.label, ms: Math.round((j.end ?? j.start) - j.start), error: j.error?.message, logs: j.logs.map((l) => l.text) })),
  usage: r.report.usage, bill: r.report.bill, servers: r.report.servers.map(({ samples, ...s }) => s), outbox: r.report.outbox,
  ...(r.report.stranger && { stranger: r.report.stranger }),
});

export const source = (id) => link(fact(id));
