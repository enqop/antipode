# Antipode

A place to learn Cloudflare: 51 lessons, a playground and a command line around one simulator, which runs real Worker code, real `wrangler.jsonc` and real Terraform on an invented planet. No build step, no dependencies at runtime, no account.

Two kinds of people work here with you. **Learners** have cloned it to understand Cloudflare. For them, the repository is a tool, and the skills in `.claude/skills` say what each of them is good for. Do not change the repository when somebody only wants to learn; their work belongs into `my/`, which git ignores. **Contributors** want to change the repository itself. The rest of this page is for them.

## What matters

- **Beginners read this.** Every new word is explained where it appears. Short sentences, plain words, no long dashes. A test looks for the dashes and for unexplained words.
- **What is said has to be true, today.** Prices, limits and rules come from `facts/facts.js`, each with its sentence in Cloudflare's documentation. The simulator calculates with the same list. Numbers in a text come from the run and are not typed.
- **What is simplified is said**, in `src/content/honest.js`. If you simplify something new, add it there.
- **What works here should work there.** `tools/real/` gives the programs and settings to Cloudflare's own runtime, to Wrangler and to Terraform.
- The attacker exists on the planet only. No working recipe against a real product, and no way to point it at a real address.
- It is an independent project. No logo of Cloudflare, and nothing that looks as if it came from them.

## Where things are

| | |
|---|---|
| `lessons/<id>/` | one lesson: `lesson.js` and its files. How they are made: `docs/lessons.md` |
| `src/sim/` | the planet. `run.js` takes a scene and returns a report, as plain data |
| `src/content/` | everything that is text: order of the lessons, atlas, errors, threats, words |
| `src/ui/`, `css/site.css` | the page. `h()` makes elements, the hash is the address |
| `css/system.css` | the design system: tokens, our theme, and the rule for what is current. Made by `tools/make-design.mjs`, never by hand |
| `src/cli/`, `bin/` | the command line |
| `labs/comet/` | the last lesson as a real project, with its own packages and tests |
| `facts/` | numbers with their sources |
| `docs/` | how the simulator, the lessons and the mentor are made, and why |

## Commands

```sh
npm start                                         # the page, http://localhost:4173
npm test                                          # everything, about a minute on four cores
LESSON=cache,d1 node --test test/lessons-1.test.mjs   # only these lessons
node tools/try.mjs cache                          # a lesson in the terminal, with and without its solution
npm run facts                                     # are the sentences still in the documentation?
cd labs/comet && npm test                         # the reference app, in Cloudflare's runtime
```

Amber (`--signal`) means one thing on the page: you are here. Blue (`--primary`) is the main action, one at a time. Orange, blue and green on the planet say where an answer came from. New colors go in as tokens.

For a change on the page, look at it: wide and at 390 pixels, light and dark, and with the keyboard only.
