# Helping

The best help is small and exact. “On the third page of the lesson about D1, I did not understand what a row is” is worth more than you think, because you are the only one who can still see it.

## Something is wrong

- **A text that you did not understand.** Open an issue with the lesson and the sentence. No solution needed.
- **A number that has changed.** Cloudflare changes prices and limits, and that is normal. Send the page that says so. Or repair it: in `facts/facts.js`, change the value and the quote. The lessons, the bills and the simulator read it from there. `npm run facts` says if the quote is on the page.
- **The planet does something that Cloudflare does not do.** Look first in [How honest is it?](docs/how-honest.md), maybe it is on purpose. If not, a few lines of a Worker and both answers are a perfect report.

## Work on it

Node.js 22.13 or newer. The packages are only for the page.

```sh
npm install                                           # once
npm run dev                                           # the page, and it follows your changes
npm start                                             # the page as others get it, http://localhost:4173
npm test                                              # everything, about a minute
LESSON=cache node --test test/lessons-1.test.mjs      # one lesson
node tools/try.mjs cache                              # the same lesson in the terminal, with and without its solution
```

The simulator, the lessons and the command line need no packages and no build step, and it should stay like that: whoever clones this today can still run them in ten years. The page is made with React and the components of [Livery](https://github.com/enqop/livery), which are copied into `src/ui/components`. For a change on the page, run `npm run types`, `npm run design` and, after `npm run build`, `npm run layout`. The last one opens every page in Chrome at four widths and fails on text that is cut off, squeezed or covered. Then look at it wide and at 390 pixels, light and dark, and once with the keyboard only.

What is where, and what matters here, is in [CLAUDE.md](CLAUDE.md). It is written for people too.

## A new lesson

Best of all is something that really happened to you. [How a lesson is made](docs/lessons.md) explains the format, and if you use Claude Code, `/new-lesson` makes a first version with you.

Before you send it:

1. The first step makes people feel a problem, before the product has a name.
2. The mistake in it is one that a clever person makes.
3. Each number comes from the run, or from `facts/facts.js` with its source.
4. A question has one answer that is right and others that a sensible person would choose. The right one is not the longest, and each wrong one says why it is wrong.
5. The tests pass. They play each step, check that the goal is not reached before and is reached after the solution, and look for words that nobody has explained.

Attacks are welcome if they happen on the planet, to the observatory, and if the lesson is about closing the door. Nothing that works against a real product as it is, please.

## A new call for the night shift

The calls are in [`src/content/shift.js`](src/content/shift.js). Somebody says what they see, in their own words. The call never names the product, because the caller does not know it. The tests check that it is broken at first, that the solution repairs it, and that no product is named before it is solved.

## Compare with the real thing

This needs packages, so it has its own folder. The first two lines take a minute, the rest some more.

```sh
cd tools/real
npm install
node compare.mjs        # 146 small programs, here and in Cloudflare's own runtime
node lessons.mjs        # every project of every lesson through wrangler deploy --dry-run
node terraform.mjs      # every .tf through terraform validate. Needs terraform
```

If you change something under `src/sim/`, add a small program to `programs.mjs` that shows it. Then nobody has to believe you.

## Sending it

One pull request for one thing, with a sentence about what a learner will notice. By sending it you agree that it is published under the [MIT license](LICENSE).
