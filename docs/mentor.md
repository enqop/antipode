# How the mentor is made, and why

`.claude/` turns Claude Code into somebody to ask about Cloudflare. This page explains the decisions in it, for people who want to change it, or build something like it for another subject.

## The idea

A language model knows a lot about Cloudflare, and part of it is from last year. It also cannot know how *your* code behaves with two hundred visitors from Asia. A good engineer has the same problem, and solves it by trying. So the most important thing here is not a text. It is a tool: a command line that puts any Worker project on a simulated planet, in seconds, without an account, always with the same result. The skills mostly say what a good answer looks like, and that this tool exists.

## Written for a model that can think

In November 2026, engineers at Anthropic wrote about [“unhobbling”](https://claude.dev/blog/unhobbling-agent-harnesses): many instructions, checks and roles that were built around older models hold newer ones back. We have tried to take that seriously. What follows from it here:

**Goals, not steps.** No skill says “first do this, then that”. Each begins with what the person should have at the end, and how one recognises that it is good. There are two exceptions, where the order itself is the knowledge: a practice night in `on-call`, which only works if the cause stays hidden, and the order in which one closes doors after a break-in.

**Reasons, not commands.** There is no NEVER and no ALWAYS. If something matters, the sentence says why. “Secrets go from their hands into Wrangler. They do not belong into this conversation.” A model that knows the reason also does the right thing in the case that we did not think of.

**What it cannot know.** The skills do not explain what a Worker is. They contain what is specific: what usually goes wrong on this platform ([traps.md](../.claude/skills/architect/traps.md)), what the tool can do, where the current facts are, what a finished example looks like.

**One tool that explains itself.** `antipode help` is written for people. A model reads it when it needs it, so no skill repeats it. All commands also give JSON.

**Trust, and one real border.** Nobody checks each step. The borders are not made of words, either: before anything changes a real account, Claude Code asks you. That is in [settings.json](../.claude/settings.json), as a rule of the program and not as a request to the model. Files with secrets cannot be read. And `ship` starts only if you call it by name.

**Few helpers, each for a reason.** A second agent costs time, and loses what the first one knows. So there are only three, for moments when that is the advantage:

- `stranger` has not read the code. Whoever has read it cannot try it like somebody from outside.
- `fresh-eyes` does not know the conversation in which a design was made, and so it sees what the design takes for granted.
- `librarian` reads forty pages so that four sentences come back.

No skill has to use them.

**No budget for thinking**, no “be brief”, no “at most three questions”. Instead: what the answer is for. “Somebody is standing in the kitchen in the middle of the night with a laptop” does more than a word limit.

## What we would like to know

We have no proof that each sentence helps. If you use this, and a skill makes an answer worse, open an issue with the question and the answer. A sentence that can go is good news.

## In your own project

```
/plugin marketplace add enqop/antipode
/plugin install antipode-lessons@antipode
```

The skills are then called `/antipode-lessons:mentor`, `/antipode-lessons:break-it` and so on, and the planet comes along. A plugin cannot bring settings with it, so the border in front of your real account is yours to build. A good beginning for `.claude/settings.json`:

```json
{
  "permissions": {
    "ask": ["Bash(*wrangler deploy*)", "Bash(*wrangler rollback*)", "Bash(*wrangler *delete*)", "Bash(*wrangler *--remote*)", "Bash(*terraform apply*)", "Bash(*terraform destroy*)"],
    "deny": ["Read(**/.dev.vars)", "Read(**/.env)", "Read(**/*.tfvars)", "Read(**/*.tfstate)"]
  }
}
```

The plugin also connects Cloudflare's own documentation server, `docs.mcp.cloudflare.com`. If you have it already, for example from Cloudflare's own plugin, switch one of them off with `/mcp`. The two plugins go well together: theirs knows the products in depth, ours has a planet to try things on.

## For another subject

If you want to build such a mentor for databases, or for the machines in your factory: begin with the tool, not with the prompts. Something that runs the real thing in a safe place, is fast, gives the same result each time, and says what it cannot do. Then write down what goes wrong again and again. Then what a good answer is. The rest, the model already knows.
