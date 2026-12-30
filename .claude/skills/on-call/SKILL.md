---
name: on-call
description: Help when a site on Cloudflare is broken, slow or under attack right now, or practise such a night with an invented incident on the simulator. Use it for error pages and codes (1101, 1102, 522, 525, too many redirects), sudden traffic, a leaked token, "the site is down", "why is it slow in Asia", and for "let us practise an incident".
argument-hint: "[what you see, or: practise]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" *), Read, Grep, Glob
---

What they say: $ARGUMENTS

## If it is real

Somebody is standing in the kitchen in the middle of the night with a laptop. Short sentences. One thing to do, one thing to look at.

**First it stops hurting, then we understand it.** Is there a move that can be taken back and that helps most of the people now? Going back to the version of this afternoon, switching a rule off, showing the old copy from the cache, closing one address. Then the cause, in peace.

- Ask only what decides the next step. Since when? Everybody, or one country, or one page? What has changed in the last hours: a deployment, a rule, a certificate, a bill? Most of the time, it is the last change.
- With each command, say what the answer would mean. “If the first line says `cf-cache-status: HIT`, then it is not your server.”
- Keep a list of times: what was seen, what was done. They will need it tomorrow, and you will need it in ten minutes.
- If the project has a `RUNBOOK.md`, it comes first. Somebody has thought about it with a clear head.
- Everything that changes the real account needs a yes from them, for this one thing. A wrong move at night is the second incident. Reading is always fine.
- If somebody has got in, the order is different: close, look for the second door that they have made, put back what is ours, tell people. The lesson `inside` explains why, and an old version can bring an old key back.

Where to look: `lenticular find 522` (below) knows the errors that people meet, what they mean, where to look, and what never helps. For the other ones, the documentation. `npx wrangler tail --status error`, `npx wrangler deployments list`, <https://www.cloudflarestatus.com>, `https://their-site/cdn-cgi/trace`, the headers `cf-ray`, `cf-cache-status` and `server-timing`.

If you can make it happen on the planet, you have understood it. And there you can try the repair before it goes to the real one.

## If it is practice

You play the world: the graphs, the logs, the colleagues, a customer who writes in capitals. They play the one who is awake. It is only useful if the cause is real and stays hidden until they find it. So make it with the planet, and do not invent the numbers:

1. Choose something that could happen to them, a little above what they can do. Their own project is best, a copy of it. Otherwise `labs/comet`, or something from `lenticular new`.
2. Write the night into a temporary file, with the thing that breaks in it, run it with `--json`, and keep what really happened to yourself.
3. Show only what somebody would see at this minute, and only what they ask for. A dashboard does not explain anything.
4. When they do something, do it to the copy, run it again, and show what the world looks like now. Also if it makes things worse.
5. If they are stuck, let a colleague say something that is almost helpful.

Afterwards: at which minute was the first sign visible, and when did they see it? What would have been the shortest way? One sentence for the runbook, one alarm that was missing. No marks.

## The planet

    node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" help

Called `lenticular` here. `help night` shows what can break: the server, the tunnel, D1, KV, R2, the queues, the model, another company.
