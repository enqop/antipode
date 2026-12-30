// Claude Code with this repository: three conversations to watch, how to begin,
// what to say, and why there are so few rules in it.

import { h, icon, calm } from './dom.js';
import { md, inline } from './md.js';
import { perform } from './runner.js';
import { listing } from './editor.js';
import { line, placed, where } from './ask.js';
import { talks } from '../content/talks.js';
import { skills, spoken, REPOSITORY } from '../content/skills.js';
import { diffText } from '../diff.js';

// -------------------------------------------------------- the conversations ---

/** What a run looks like from far away. All runs of one conversation have the same scale. */
function picture(p, most) {
  if (p.bars) return h('dl.weigh', p.bars.map(([name, n, say]) => h('div', h('dt', name), h('dd', h('i', { style: { '--w': `${Math.max(1, (n / most) * 100)}%` } }), h('span', say)))));
  let have = 0;
  return h('.queue', { role: 'img', 'aria-label': p.say }, p.dots.map((yes) => h('i', { class: !yes ? 'no' : ++have > p.fit ? 'over' : 'yes' })));
}

function talk() {
  const log = h('ol.exchange', { 'aria-live': 'polite' });
  const go = h('button.btn', { type: 'button' });
  const tabs = talks.map((t) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => open(t) }, t.tab));
  let turn = 0;
  let t;
  let i;
  let now;
  let before;
  let most;
  let last;

  function add(...children) {
    const li = h('li', ...children);
    log.append(li);
    return li;
  }
  /** The name stands there only when somebody else begins to speak. */
  const who = (name) => h(last === name ? 'p.who.sr' : 'p.who', (last = name));
  function open(which) {
    turn++;
    t = which;
    i = 0;
    now = before = most = last = undefined;
    log.replaceChildren();
    tabs.forEach((b, n) => b.setAttribute('aria-pressed', String(talks[n] === t)));
    on();
  }
  /** Go on until it is their turn again. */
  async function on() {
    const mine = ++turn;
    go.hidden = true;
    for (; i < t.moves.length; ) {
      const m = t.moves[i++];
      if (m.you) {
        add(who('You'), h('p.typed', h('strong', `/${t.skill} `), m.you));
        continue;
      }
      if (m.run) {
        last = 'the planet';
        const li = add(h('p.ran', h('code', m.run)), h('p.wait', { role: 'status' }, 'It runs …'));
        const r = await perform({ kind: 'scene', module: 'content/playground.js', name: 'play', args: { files: { ...t.files, ...m.in } } });
        if (mine !== turn || r.cancelled) return;
        if (!r.ok) return void (li.lastChild.textContent = r.mistake.message);
        before = now;
        now = r.report;
        const p = t.picture(now);
        most ??= Math.max(...(p.bars ?? []).map(([, n]) => n));
        li.lastChild.replaceWith(picture(p, most));
        continue;
      }
      const li = add(who('Claude'), h('.prose', { html: md(m.say(now, before)) }));
      if (m.change) for (const [path, text] of Object.entries(m.change)) li.append(listing('changes.diff', diffText(t.files[path], text), { label: path }));
      if (m.guess) return void li.append(guess(m.guess));
      if (i < t.moves.length && (m.change || t.moves[i].you)) return void next(t.moves[i].run ? 'Let it run again' : 'Ask further');
    }
    next('From the beginning', () => open(t));
  }
  function next(label, f = on) {
    go.replaceChildren(icon(f === on ? 'play' : 'again'), label);
    go.onclick = f;
    go.hidden = false;
  }
  const guess = (g) => {
    const buttons = g.options.map((o, n) => h('button.option', { type: 'button', onclick: () => {
      if (buttons[0].disabled) return;
      buttons.forEach((b, k) => {
        b.disabled = true;
        b.setAttribute('aria-pressed', String(k === n));
        b.classList.add(k === g.right ? 'right' : k === n ? 'wrong' : 'rest');
      });
      on();
    } }, o));
    return h('fieldset.guess', h('legend.sr', 'Your guess'), buttons);
  };

  const el = h('section.talks', { 'aria-labelledby': 'talks' },
    h('.wrap',
      h('h2', { id: 'talks' }, 'It does not guess. It tries.'),
      h('.prose', h('p', 'Three conversations. The words are written in advance, as an example. The numbers are not: the planet works them out in your browser, now.')),
      h('.seg', { role: 'group', 'aria-label': 'Which conversation?' }, tabs),
      h('.deck', log, h('p.actions', go))));
  // The first one begins when somebody looks at it.
  if (calm()) open(talks[0]);
  else new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return;
    o.disconnect();
    if (!t) open(talks[0]);
  }, { threshold: 0.2 }).observe(el);
  return el;
}

// ---------------------------------------------------------------- the rest ---

const BEGIN = {
  false: ['The repository has everything: the lessons, the planet, and the skills.', `git clone https://github.com/${REPOSITORY}\ncd lenticular\nclaude`],
  true: ['The skills come as a plugin, and bring the planet along. Then they work in any folder. In Claude Code, type:', `/plugin marketplace add ${REPOSITORY}\n/plugin install lenticular@lenticular`],
};

/** What people usually write for a model, and what is written here. */
const INSTEAD = [
  ['First do this, then this, then this', 'What the person should have in the end, and how one recognises that it is good. The way there is different each time.'],
  ['NEVER and ALWAYS, in capital letters', 'The reason. Whoever knows it also decides well where no rule was written.'],
  ['A second model that approves every step', 'Tests that fail, and a question to you before anything on your real account changes.'],
  ['Everything about Cloudflare, copied', 'What goes wrong again and again, and where today’s page is. A copy is old next month.'],
  ['Twenty small tools', 'One command line that explains itself. People can use it, too.'],
  ['A team of agents for everything', 'Three helpers, for the rare moments when it is an advantage to **not** know the conversation.'],
];

export function mentorPage() {
  return h('.mentorpage',
    h('.wrap', h('header.head', h('h1', 'Somebody to ask'),
      h('p.lead', 'This repository makes Claude Code a mentor for Cloudflare, an architect, and somebody who breaks what you have built before others do. It can put your project on the simulated planet, let a thousand people in, switch the database off, and look at what happens.'))),
    talk(),
    h('section', h('.wrap',
      h('h2', 'How to begin'),
      h('.prose', h('p', { html: inline('You need [Claude Code](https://code.claude.com/docs/en/overview) and Node.js 22 or newer. You do not need an account at Cloudflare.') })),
      where(),
      placed((own) => [h('p', BEGIN[own][0]), listing('terminal', BEGIN[own][1], { label: null })]))),
    h('section', h('.wrap',
      h('h2', 'What you can say'),
      h('.prose', h('p', 'You can also just ask. Then Claude chooses by itself. Only “ship” waits until you call it by its name.')),
      placed((own) => h('dl.sayings', skills.map((s) => h('div', h('dt', s.name), h('dd', h('p', { html: inline(s.gives) }), line(spoken(`/${s.id} ${s.say}`, own))))))))),
    h('section', h('.wrap',
      h('h2', 'Why there are so few rules in it'),
      h('.prose', h('p', { html: inline('A good colleague does not need a checklist for thinking. They need to know what it is for, what is special here, and what must not happen. The people who make Claude have [written down](https://claude.dev/blog/unhobbling-agent-harnesses) that the same is true for models by now: many instructions that once helped are in the way today. So this is what we have left out, and what stands there instead.') })),
      h('table.instead', h('thead', h('tr', h('th', { scope: 'col' }, 'You would expect'), h('th', { scope: 'col' }, 'What is there'))),
        h('tbody', INSTEAD.map(([no, yes]) => h('tr', h('td', no), h('td', { html: inline(yes) }))))),
      h('.prose', h('p', { html: inline(`All of it is text that you can read and change: [the skills](https://github.com/${REPOSITORY}/tree/main/.claude/skills), and [more about the reasons](https://github.com/${REPOSITORY}/blob/main/docs/mentor.md).`) })))),
    h('section', h('.wrap.pair',
      h('div', h('h2', 'Where it stops'), h('ul',
        h('li', 'Before it deploys, deletes, rolls back or writes into a real database, Claude Code asks you. This is a setting in the repository, not a request to the model. In a project of your own, your own settings count.'),
        h('li', 'It tries attacks on the planet only. There is no way to point the stranger at a real address.'),
        h('li', 'Files with secrets stay closed. The planet invents its own.'))),
      h('div', h('h2', 'What leaves your computer'), h('ul',
        h('li', 'The planet sends nothing anywhere. It has no account, no counter, and no server.'),
        h('li', 'What you say to Claude Code goes to Anthropic, as always.'),
        h('li', 'Questions about the documentation go to Cloudflare’s own server for that. You can switch it off.'))))),
    h('section', h('.wrap',
      h('h2', 'It also works without Claude'),
      h('.prose', h('p', 'The command line is for people first. In the folder of any Worker project:')),
      listing('terminal', 'lenticular run . --say "200 people from Europe open /" --say "at 5s, D1 breaks"\nlenticular stranger . --form /login --field "/search?q="\nlenticular price workers.requests=30M d1.read=2B r2.gb=500\nlenticular find 1101', { label: null }),
      h('.prose', h('p', { html: inline('In this repository, write `node bin/lenticular.mjs` in place of `lenticular`, or call `npm link` once.') })))));
}
