---
name: threat-model
description: Write or renew THREATS.md for a project together with its owner - what is worth protecting, what can happen, what stops it and where that is tested, what is accepted. Covers attacks by programs with language models, side doors, stolen keys, packages and agents. Use it for "threat model", "security review of the whole project", "what should we protect", "are we ready for AI-driven attacks".
argument-hint: "[the project's folder, or a part of it]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" *), Read, Grep, Glob
---

Project: $ARGUMENTS

The result is one page that a new colleague reads on the first day, and that a coding assistant reads before it changes something. It says what is worth protecting here, what has been decided, and what can happen: for each point who stops it and where that is tested, or that it is open, or that it is accepted and by whom. If it gets longer than two screens, nobody reads it. A page that says “open” three times honestly is worth more than one that is green everywhere.

A finished one, to see the form: `${CLAUDE_SKILL_DIR}/../../../labs/comet/docs/THREATS.md`. If there is already such a page in the project, renew it: what is new in the code since then, what is no longer true?

## What only they know

The code shows how things are protected. It does not show what is worth it. So talk about that first, in a few questions:

- What would be the worst morning? Which headline, which call?
- What here could somebody sell, or use against one of your users?
- Who can get in today, with which key, and would you notice?
- What have you decided to live with?

## What you can find out

    node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" threats

lists 28 things that happen to sites today, with what has changed since programs with language models do them, how one notices them, which of the eight layers stops them, and the lesson. `threats <id>` has all about one. `threats --have login,personal,agent` leaves only those that fit the project. It is a list to think with. A threat that does not fit does not belong on the page, and what is special about this project is not in the list.

Then look: `wrangler.jsonc`, the Terraform files, the workflows, `src/`. Where a wall is claimed, find the line that builds it, and the test that would fail without it. Where the planet can try it, let it: `stranger <folder>` for doors, foreign numbers and searches, `run` for everything else.

## How to see it

Attackers are programs now. They read every error message, try every old name, combine two harmless things, and do not get tired. That changes some priorities:

- Being small protects nobody, and “nobody will find that” is not a wall.
- The time between a hole becoming known and the first try is hours. So: how fast can this project update, and what holds until then?
- Whoever comes with a valid password or key looks like a friend. What does a friend never do?
- A model that reads text from strangers can be talked into things. What is in the same room with it?
- Something will get in one day. How small is the room that it gets into, how do you notice, and what is the order of the first ten minutes?

The more a wall knows about the business, the less Cloudflare can build it for them. Whose ticket is this? No firewall can answer that.

For the first ten minutes, a `RUNBOOK.md` belongs next to it. `/on-call` can practise it with them.
