// The right half of a lesson: views of the last run, a clock, and the numbers.

import { h } from './dom.js';
import { transport } from './replay.js';
import { md } from './md.js';
import { mapView } from './views/map.js';
import { journeyView } from './views/journey.js';
import { answersView } from './views/answers.js';
import { loadView } from './views/load.js';
import { gatesView } from './views/gates.js';
import { rowsView } from './views/rows.js';
import { lanesView, wallClock } from './views/lanes.js';
import { billView } from './views/bill.js';
import { logsView } from './views/logs.js';
import { vectorsView } from './views/vectors.js';
import { planView } from './views/plan.js';
import { spreadView } from './views/spread.js';
import { notebookView } from './views/notebook.js';
import { worthView } from './views/worth.js';
import { mailView } from './views/mail.js';
import { keysView } from './views/keys.js';
import { screenView } from './views/screen.js';
import { circlesView } from './views/circles.js';
import { sieveView } from './views/sieve.js';
import { buildView } from './views/build.js';
import { parcelView } from './views/parcel.js';
import { topView } from './views/top.js';
import { inboxView } from './views/inbox.js';
import { alarmsView } from './views/alarms.js';
import { runbookView } from './views/runbook.js';
import { bookView } from './views/book.js';
import { roadsView } from './views/roads.js';
import { wallsView } from './views/walls.js';

const VIEWS = {
  planet: ['Planet', mapView], journey: ['Journey', journeyView], answers: ['Answers', answersView], load: ['Server', loadView], gates: ['Gates', gatesView],
  rows: ['Rows', rowsView], lanes: ['Timeline', lanesView], bill: ['Bill', billView], logs: ['Requests', logsView], vectors: ['Meaning', vectorsView], plan: ['Plan', planView], spread: ['Waiting', spreadView], notebook: ['The stranger', notebookView], worth: ['Who is worth it', worthView], mail: ['Mailbox', mailView], keys: ['The key', keysView], screen: ['The screen', screenView], circles: ['Three circles', circlesView], sieve: ['The guard', sieveView], build: ['The build', buildView], parcel: ['The parcel', parcelView], top: ['The list', topView], inbox: ['The telephone', inboxView], alarms: ['Thirty nights', alarmsView], runbook: ['The night', runbookView], book: ['The audit log', bookView], roads: ['Eight roads', roadsView], walls: ['What is left', wallsView],
};
const MOVING = new Set(['planet', 'journey', 'answers', 'load', 'gates', 'lanes', 'rows', 'logs', 'spread', 'notebook', 'mail', 'keys', 'screen', 'sieve', 'build', 'parcel', 'inbox', 'runbook', 'roads']);

export function stage() {
  const tabs = h('.tabs.views', { role: 'tablist', 'aria-label': 'Ways to look at it' });
  const pane = h('.pane', { role: 'tabpanel', tabindex: '-1' });
  const read = h('dl.read', { 'aria-live': 'polite' });
  const after = h('.after', { 'aria-live': 'polite' });
  const idle = h('.idle', h('p', 'Nothing has happened yet.'));
  const play = transport((t, show) => view?.draw(t, show));
  const el = h('section.stage', { 'aria-label': 'What happened' }, h('.glass', tabs, pane, play.el), read, after);
  let view = null;
  let current = null;
  let now = null;
  let before = null;
  let options = {};

  const choose = (name) => {
    current = name;
    view?.close?.();
    tabs.replaceChildren(...(options.views ?? []).map((v) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(v === name), onclick: () => (choose(v), tabs.querySelector('[aria-selected="true"]').focus()) }, VIEWS[v][0])));
    tabs.hidden = (options.views ?? []).length < 2;
    pane.className = `pane v-${name}`;
    const host = h('.view');
    pane.replaceChildren(host);
    view = VIEWS[name][1](host, now.report, { ...options, focus: now.focus, tells: now.tells });
    play.el.classList.toggle('dim', !MOVING.has(name));
    play.redraw();
  };

  const numbers = (list) => {
    read.replaceChildren(...list.map(([label, value, note]) => {
      const was = before?.find((b) => b[0] === label)?.[1];
      return h('.num', h('dt', label), h('dd', { class: String(value).length > 26 ? 'long' : '' }, String(value), note ? h('small', ` ${note}`) : null, was !== undefined && String(was) !== String(value) ? h('span.was', `was ${was}`) : null));
    }));
    before = list;
  };

  pane.append(idle);
  play.el.hidden = true;
  return {
    el,
    /** A new step begins. */
    reset(o) {
      options = o;
      current = null;
      now = null;
      before = null;
      view?.close?.();
      view = null;
      play.pause();
      play.el.hidden = true;
      tabs.hidden = true;
      read.replaceChildren();
      after.replaceChildren();
      pane.className = 'pane';
      pane.replaceChildren(h('.idle', h('p', o.idle ?? 'The planet is waiting.')));
      el.hidden = Boolean(o.none);
    },
    busy(on) {
      el.classList.toggle('busy', on);
    },
    /** A run is over: show it. `done` is called when the replay has reached the end. */
    show(result, { still, done } = {}) {
      now = result;
      if (result.views) options = { ...options, views: result.views };
      const keep = (options.views ?? []).includes(current) ? current : (options.views ?? ['planet'])[0];
      after.replaceChildren();
      choose(keep);
      play.load(result.report, {
        seconds: options.seconds, still, say: options.wall ? wallClock(result.report, options.wall) : null,
        done: () => {
          numbers(result.read ?? []);
          if (result.after) after.innerHTML = md(result.after);
          done?.();
          done = null;
        },
      });
    },
    clear() {
      before = null;
    },
  };
}
