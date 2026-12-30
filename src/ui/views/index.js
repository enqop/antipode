// The ways to look at a run: the name on the tab, and who draws it.
// Each one gets an element and a report, and gives back draw(t) for every moment of the replay.

import { mapView } from './map.js';
import { journeyView } from './journey.js';
import { answersView } from './answers.js';
import { loadView } from './load.js';
import { gatesView } from './gates.js';
import { rowsView } from './rows.js';
import { lanesView, wallClock } from './lanes.js';
import { billView } from './bill.js';
import { logsView } from './logs.js';
import { vectorsView } from './vectors.js';
import { planView } from './plan.js';
import { spreadView } from './spread.js';
import { notebookView } from './notebook.js';
import { worthView } from './worth.js';
import { mailView } from './mail.js';
import { keysView } from './keys.js';
import { screenView } from './screen.js';
import { circlesView } from './circles.js';
import { sieveView } from './sieve.js';
import { buildView } from './build.js';
import { parcelView } from './parcel.js';
import { topView } from './top.js';
import { inboxView } from './inbox.js';
import { alarmsView } from './alarms.js';
import { runbookView } from './runbook.js';
import { bookView } from './book.js';
import { roadsView } from './roads.js';
import { wallsView } from './walls.js';

export const VIEWS = {
  planet: ['Planet', mapView], journey: ['Journey', journeyView], answers: ['Answers', answersView], load: ['Server', loadView], gates: ['Gates', gatesView],
  rows: ['Rows', rowsView], lanes: ['Timeline', lanesView], bill: ['Bill', billView], logs: ['Requests', logsView], vectors: ['Meaning', vectorsView], plan: ['Plan', planView], spread: ['Waiting', spreadView], notebook: ['The stranger', notebookView], worth: ['Who is worth it', worthView], mail: ['Mailbox', mailView], keys: ['The key', keysView], screen: ['The screen', screenView], circles: ['Three circles', circlesView], sieve: ['The guard', sieveView], build: ['The build', buildView], parcel: ['The parcel', parcelView], top: ['The list', topView], inbox: ['The telephone', inboxView], alarms: ['Thirty nights', alarmsView], runbook: ['The night', runbookView], book: ['The audit log', bookView], roads: ['Eight roads', roadsView], walls: ['What is left', wallsView],
};
/** Those that change with time, and so get a player. */
export const MOVING = new Set(['planet', 'journey', 'answers', 'load', 'gates', 'lanes', 'rows', 'logs', 'spread', 'notebook', 'mail', 'keys', 'screen', 'sieve', 'build', 'parcel', 'inbox', 'runbook', 'roads']);
