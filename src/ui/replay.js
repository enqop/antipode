// The run is over before anybody has seen anything. This plays it back: slowly
// where a lot happened, and quickly through the hours when nothing did.

import { h, icon, calm, time } from './dom.js';

/** Turn a report into stretches of time, each with a length on the screen. */
export function timeline(report, { seconds } = {}) {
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
  const length = 1000 * (seconds ?? Math.max(2.6, Math.min(2.6 + Math.log10(Math.max(1, active / 250)) * 3.2, cuts.length > 6 ? 5 : 12)));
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

/** Play, pause, drag. Calls draw(ms) for every picture. */
export function transport(draw) {
  let line = null;
  let f = 1;
  let playing = false;
  let say = null;
  let last = 0;
  let frame = 0;
  let start = 0;
  let again = () => {};
  const button = h('button.icon.play', { type: 'button', onclick: () => (playing ? pause() : play(f >= 1 ? 0 : f)) });
  const range = h('input.track', { type: 'range', min: '0', max: '1000', value: '1000', 'aria-label': 'Moment', oninput: () => { pause(); go(range.value / 1000); } });
  const clock = h('output.clock');
  const marks = h('.cuts', { 'aria-hidden': 'true' });
  const el = h('.transport', button, h('.trackbox', marks, range), clock);

  const face = () => {
    button.replaceChildren(icon(playing ? 'pause' : f >= 1 ? 'again' : 'play'));
    button.setAttribute('aria-label', playing ? 'Pause' : f >= 1 ? 'Play again' : 'Play');
  };
  const go = (to) => {
    f = to;
    const ms = line.at(f);
    range.value = String(Math.round(f * 1000));
    range.style.setProperty('--f', `${f * 100}%`);
    clock.textContent = say?.(ms) ?? (time(ms) || '0 ms');
    range.setAttribute('aria-valuetext', clock.textContent);
    draw(f >= 1 ? Infinity : ms, ms);
  };
  const step = (now) => {
    if (!playing) return;
    if (!el.isConnected) return void (playing = false);
    const dt = Math.min(64, now - last);
    last = now;
    go(Math.min(1, f + dt / line.length));
    if (f >= 1) (playing = false), face(), again();
    else frame = requestAnimationFrame(step);
  };
  const play = (from = 0) => {
    f = from;
    playing = true;
    face();
    last = performance.now();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(step);
  };
  const pause = () => {
    playing = false;
    face();
  };
  return {
    el, pause,
    get playing() { return playing; },
    /** Show a new run. Quiet people see its end at once and can press play. */
    load(report, options = {}) {
      line = timeline(report, options);
      say = options.say;
      again = options.done ?? (() => {});
      start = report.start;
      marks.replaceChildren(...line.cuts.map((c) => h('span', { style: { left: `${c.x * 100}%`, width: `${c.width * 100}%` }, title: `${time(c.to - c.from)} in which nothing happens` })));
      el.hidden = line.length === 0;
      if (options.still || calm()) (pause(), go(1), again());
      else play(0);
      face();
    },
    redraw: () => line && go(f),
    get start() { return start; },
  };
}
