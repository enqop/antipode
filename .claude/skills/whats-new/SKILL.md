---
name: whats-new
description: Find out what has changed at Cloudflare and what it means for a project, a lesson or a number in this repository. Use it for "what is new at Cloudflare", "is this still true", "is there a better way by now", and to bring the facts of Lenticular up to date.
argument-hint: "[a project, a product, or nothing]"
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" *), Read, Grep, Glob, WebFetch(domain:developers.cloudflare.com), WebFetch(domain:blog.cloudflare.com)
---

For: $ARGUMENTS

Cloudflare publishes something almost every day. Hardly any of it matters to one person. The value of your answer is in what you leave out: name what changes a decision, a line of code, a bill or a risk of theirs, and say what they should do about it, if anything. “Nothing that concerns you since October” is a fine answer.

## Sources

- The changelog, by product: <https://developers.cloudflare.com/changelog/>. The documentation server `cloudflare-docs`, if it is connected, searches the current pages.
- For what a project uses: its `wrangler.jsonc`, `package.json` and Terraform files. Look at the compatibility date, too. Newer dates change how things behave, and the list is at <https://developers.cloudflare.com/workers/configuration/compatibility-flags/>.
- `node "${CLAUDE_SKILL_DIR}/../../../bin/lenticular.mjs" find <word>` says what was true on the day when the facts were last checked, which it prints.

Give the date and the link for each thing. Announced, in beta, and available to everybody are three different things. So are the free plan and Enterprise.

## If it is about this repository

Every price, limit and rule is in `facts/facts.js`, with the sentence in the documentation from which it comes. `node tools/check-facts.mjs` looks for all these sentences. If one is gone, read the page: often only the wording is new. If the number is new, change it there, with the new sentence and the date in `CHECKED`. The simulator calculates with the same list, so the lessons follow by themselves, and `npm test` shows where a lesson no longer teaches what it says. That is the interesting part: a changed limit can turn good advice into bad advice. Then the text has to change, not the test.

New products belong into `src/content/atlas.js`. If a new product makes a whole lesson unnecessary, say so.
