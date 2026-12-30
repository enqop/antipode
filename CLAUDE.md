# Antipode

A place to learn Cloudflare: 51 lessons, a playground and a command line around one simulator, which runs real Worker code, real `wrangler.jsonc` and real Terraform on an invented planet. The simulator, the lessons and the command line need no packages and no build step. The page is made with React and the design system Livery, and Vite builds it. No account.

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
| `src/content/diagrams.js` | the diagrams: parts, arrows and steps, as text. The format is explained at the top |
| `src/ui/` | the page, in React. The hash is the address. `views/` draws what happened in a run |
| `src/ui/components/` | Livery: buttons, tabs, forms, colors. Copied in with `npx shadcn@latest add enqop/livery/<name>`, and only what the page uses |
| `src/ui/styles/` | our pictures only |
| `scripts/livery/` | Livery's check for `npm run design`, copied in the same way |
| `vendor/` | SQLite, as it came |
| `src/cli/`, `bin/` | the command line |
| `labs/comet/` | the last lesson as a real project, with its own packages and tests |
| `facts/` | numbers with their sources |
| `docs/` | how the simulator, the lessons and the mentor are made, and why |

## Commands

```sh
npm install                                       # once, for the page
npm run dev                                       # the page, and it follows your changes
npm start                                         # builds and opens the page, http://localhost:4173
npm test                                          # everything, about a minute on four cores
LESSON=cache,d1 node --test test/lessons-1.test.mjs   # only these lessons
node tools/try.mjs cache                          # a lesson in the terminal, with and without its solution
npm run types && npm run design                   # after a change on the page
npm run build && npm run layout                   # every page at four widths: is text cut off, squeezed or covered?
npm run facts                                     # are the sentences still in the documentation?
cd labs/comet && npm test                         # the reference app, in Cloudflare's runtime
```

The page wears Livery's theme Onyx **as it is**, dark unless somebody chooses light. Do not add a theme of our own, and do not change its colors, corners, sizes or typefaces. `src/ui/styles/index.css` gives the pictures short names for the theme's colors, and a new color is one of those. The files in `src/ui/components/` are Livery's, so repair a mistake there first in [Livery](https://github.com/enqop/livery), and then take the new version with the same command and `--overwrite`. Its [docs](https://github.com/enqop/livery/blob/main/docs/index.md) say when to use which component. One default button at a time, and the signal color only for what is current or running.

For a change on the page, look at it: wide and at 390 pixels, light and dark, and with the keyboard only.
