---
name: in-my-code
description: Find in somebody's own project what they have just learned about Cloudflare - state shared between requests, waiting in line, full table scans, missing time limits, public doors - and show what it does there, with numbers. Use it when a person asks to apply a lesson or an idea to their own code, or asks "do we do this?", "where do we have this?", "what could we learn from this project?".
argument-hint: "[what to look for, or nothing]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" *), Read, Grep, Glob
---

Look for: $ARGUMENTS

An idea becomes theirs when they see it in their own code. So this is about their project, not about the lesson: the place, what it means for their visitors, and what a small change would do.

If they have not said what to look for, read the project and choose the three places from which they would learn most. Something that is done well counts as one of them.

## What a good answer has

- **The place**, `file:line`, with the two or three lines that matter.
- **What it means here.** “Each visit to /orders asks the database 21 times. From Sydney, that is five seconds.” Take the number from a run, not from a rule of thumb.
- **The smallest change, and the same number again.** Show it as a diff. Apply it when they want it.
- **How sure you are.** If the code around it makes it harmless, say that it is harmless. A false alarm costs trust, and the next one is not read.
- The one thing to do first, if there are several.

If there is nothing to find, that is a good answer. Say what you have looked at.

## The planet

    node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" run . --say "10 people from Sydney open /orders"

It takes the project as it is: `wrangler.jsonc`, `.json` or `.toml`, TypeScript, packages, migrations, static files, Terraform. It runs their code on this computer, like `wrangler dev`, and nothing leaves it. It never opens `.env` or `.dev.vars`, and says at the end what it had to invent. The waterfall of a visit shows where the time goes, and `--json` has every question to the database with the rows it has read. `--seed file.sql` fills the tables; without rows, every query is fast. `help run` and `help night` have the rest.

To compare before and after, copy the folder somewhere temporary, change it there, and give both the same night.

If the project cannot run there, because it uses something that the planet does not have, read the code and say that you have not measured.

What the usual suspects look like, with the lesson for each: `${CLAUDE_SKILL_DIR}/../architect/traps.md`. When a lesson fits exactly, name it once, for example “the lesson `cpu`, on the page under #cpu”.

Leave files with secrets closed. Their names are enough.
