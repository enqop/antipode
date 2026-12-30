---
name: break-it
description: Find out how a Cloudflare project, a rule, a query or a design breaks, before its users or a stranger do - wrong data, two people with the same seat, open side doors, outages, bills. Every finding comes with something that proves it. Use it for "what could go wrong", "is this safe", "find the bug before I ship", "can somebody get around this rule".
argument-hint: "[what to break: a folder, a file, a rule, an idea]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" *), Read, Grep, Glob
---

Break this: $ARGUMENTS

The person wants to hear it from you today and not from a customer in March. What helps them is a short list of things that really happen, the worst first, each with a proof that they can run again. A long list of things that might be nicer hides the one that matters.

## What counts as a finding

- **What happens, and to whom.** “Two people hold a ticket for the same seat”, not “race condition”.
- **The proof.** Best is a night on the planet: one or two sentences, and what came out. Or a page of the stranger's notebook. Or a query plan. If you could not prove it, say so and say why you still believe it.
- **Where**, as `file:line`.
- **The smallest change that ends it.** Try it, and show the same night again. Do not touch their files before they say yes; a copy in a temporary folder is fine.

Then, in a few lines: what you have tried without finding anything, and what you could not look at. And what is good and should stay as it is, if there is something that a hurried colleague could take away.

## Ways to break things

Think about what this thing promises, and then attack exactly that. What does it hold: money, seats, names, trust? Where does it say “cannot happen”? These have found something again and again:

- The same second: two people, one seat. The same person, twice, because the first answer got lost.
- Something in the middle dies: after the booking and before the letter. The mail service, the database, the model that never answers.
- A robot comes first, from a far away city.
- Somebody changes the number in the address, takes the other address, sends one apostrophe, sends four thousand of them, sends nothing.
- Old and new version at the same time. The way back.
- A hundred times as many: what gets slow, what gets expensive, which limit comes first?
- Text from a stranger lands in front of a model that has tools.

What the usual mistakes look like in code: `${CLAUDE_SKILL_DIR}/../architect/traps.md`.

## The planet

    node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" help

Called `lenticular` here. `run <folder> --say "…"` plays an evening with exactly the people and the outages that you describe. Compare: `--say "8s to 9s, 50 people from everywhere post {\"seat\": 7} to /book"`. With `--json --full`, you see every visit, every question to the database, every log line. `stranger <folder>` sends a visitor that looks for side doors, foreign numbers and open searches; give it addresses with `--form`, `--field`, `--number`, `--cookie`. Its quiet notebook proves nothing: it has not read the code. You have.

The simulated Durable Objects, queues, D1 and KV behave like the real ones in what they promise: one at a time, at least once, a minute late. What is different is in `lenticular help honest`.

## Where it stops

Attacks run on the planet, or on a local `wrangler dev`. Not against an address on the Internet, also not if it is theirs: from the outside, nobody can tell the difference, and somebody else may be on call. If something can only be answered there, write down what they should try and what they would see.

If you find a key or real personal data in the project, say where it is, and do not repeat it. A key that was ever in git counts as known.

For a view from outside, the agent `stranger` tries it without having read the code. Give it the folder, the full command from above, and one sentence about the site. After a long conversation about the same project, it sees doors that you have got used to.
