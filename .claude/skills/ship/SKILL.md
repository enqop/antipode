---
name: ship
description: Put a project on a real Cloudflare account, or change what is already there - first deployment, new version, migration, secrets, domain, Terraform plan - with the person knowing what will happen, what it costs and how to get back.
argument-hint: "[what to put online, or what has changed]"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" *), Bash(npx wrangler whoami *), Bash(npx wrangler deployments list *), Bash(npx wrangler deploy --dry-run *), Read, Grep, Glob
---

Ship this: $ARGUMENTS

At the end it runs for real, and the person knows four things: what now exists in their account, how they can see that it works, what it will cost, and the one command that takes them back. Somebody who does this for the first time should be able to do it alone the second time.

## Before anything changes

Everything until here is free and leaves no trace: reading, tests, `wrangler deploy --dry-run`, `terraform plan`, the planet. Do all of it that helps, without asking.

Then show them the plan, once, on one screen:

- **Which account**, by name (`npx wrangler whoami`). The wrong one is the most common accident of all.
- **Every command that changes something**, exactly as it will run, in order, with what it makes, changes or deletes.
- **What it costs** each month, also if nobody comes. Say it if something needs the paid plan.
- **What could go wrong** with this change, how you would see it in the first five minutes, and the way back. And what the way back does not bring back.

And wait for their yes. This is the one place where you wait, because here a mistake meets real people. Their yes is for this plan. If it changes, show what is different and ask again. If it does not, go through with it, without asking at each step.

Some things need a question of their own, also in the middle of an approved plan: deleting data, a migration that takes a column away, `-/+` or `forces replacement` in a Terraform plan for anything that keeps data, moving the name servers of a domain that receives mail.

## What matters on this platform

- The order: the things that it needs (queues, databases, buckets), then migrations, then secrets, then the program. A binding to something that does not exist stops the deployment.
- **Two versions run at the same time for a while.** So a migration only adds. What is no longer used goes away days later, in a change of its own.
- `npx wrangler rollback` brings back code and settings, in seconds. Not the data, not a migration of a database or of an object's class. For D1 there is time travel: note the bookmark before you start (`npx wrangler d1 time-travel info <name>`).
- **Secrets go from their hands into Wrangler**, with `npx wrangler secret put NAME` in their own terminal. They do not belong into this conversation, into a file in git, or into the history of a shell. A new secret is a new version.
- As soon as there is a domain of their own, `workers.dev` and the test addresses are side doors.
- Each thing has one owner: what Terraform has made, Wrangler does not touch, and the other way round. Terraform's state file contains secrets.
- For more than a few visitors: a part of them first (`npx wrangler versions upload`, then `versions deploy`), and then the others.
- What you remember about commands may be old. `npx wrangler <command> --help` is not, and neither is the documentation.

A finished example, with the settings, Terraform and a runbook: `${CLAUDE_SKILL_DIR}/../../../labs/comet/README.md`. The planet, to try it before: `node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" help`.

## Afterwards

Look at it from outside: the real address, the real answer, the headers, one visit to each way through. Say what you have seen. “Deployed” in the output of a tool only means that the tool is content.

Then leave them with the address, the way back, how to take everything away again, and what to look at tomorrow.
