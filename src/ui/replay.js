// The run is over before anybody has seen anything. This plays it back: slowly
// where a lot happened, and quickly through the hours when nothing did.

/**
 * Turn a report into stretches of time, each with a length on the screen.
 * @param {any} report
 * @param {{ seconds?: number, most?: number }} [options]
 */
export function timeline(report, { seconds, most = Infinity } = {}) {
  const busy = [];
  for (const t of [...report.visits, ...report.jobs]) busy.push([t.start, Math.max(t.end ?? t.start, t.start + 1)]);
  for (const e of report.events) if (e.kind === 'note' || e.kind === 'deploy' || e.kind === 'purge') busy.push([e.at, e.at + 1]);
  busy.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [a, b] of busy) {
    const last = merged.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  if (!merged.length) return { end: 0, length: 0, at: () => 0, back: () => 0, cuts: [] };
  const active = merged.reduce((n, [a, b]) => n + b - a, 0);
  const pause = Math.max(120, active * 0.06); // longer silences than this are cut short
  const parts = [];
  let x = 0;
  let t = 0;
  const cuts = [];
  const add = (from, to, width, cut) => {
    parts.push({ from, to, x, width });
    if (cut) cuts.push({ from, to, x, width });
    x += width;
  };
  for (const [a, b] of merged) {
    if (a > t) add(t, a, Math.min(a - t, pause), a - t > pause * 1.5);
    add(a, b, b - a);
    t = b;
  }
  const end = Math.max(t, report.end ?? 0);
  if (end > t) add(t, end, Math.min(end - t, pause), end - t > pause * 1.5);
  const total = x || 1;
  const length = 1000 * Math.min(most, seconds ?? Math.max(2.6, Math.min(2.6 + Math.log10(Math.max(1, active / 250)) * 3.2, cuts.length > 6 ? 5 : 12)));
  return {
    end, length, cuts: cuts.map((c) => ({ ...c, x: c.x / total, width: c.width / total })),
    /** 0…1 on the screen → milliseconds on the planet, and the way back. */
    at(f) {
      const want = f * total;
      const p = parts.find((q) => want <= q.x + q.width) ?? parts.at(-1);
      return p.from + ((want - p.x) / (p.width || 1)) * (p.to - p.from);
    },
    back(ms) {
      const p = parts.find((q) => ms <= q.to) ?? parts.at(-1);
      return Math.min(1, (p.x + ((ms - p.from) / (p.to - p.from || 1)) * p.width) / total);
    },
  };
}

/** How much is going on in each piece of the way, from 0 to 1. The silences that were cut short are flat. */
export function levels(report, line, n = 49) {
  const all = [...report.visits, ...report.jobs].map((t) => [t.start, Math.max(t.end ?? t.start, t.start + 1)]);
  const busy = Array.from({ length: n }, (_, i) => {
    const [a, b] = [line.at(i / n), line.at((i + 1) / n)];
    return all.filter(([from, to]) => from < b && to > a).length;
  });
  const most = Math.max(1, ...busy);
  return busy.map((x) => (x ? 0.22 + 0.4 * Math.sqrt(x / most) : 0.08));
}
