# How a lesson is made

A lesson is a folder: some real files, and `lesson.js`, which says what to do with them. There is nothing to build. The page, the tests and the command line all read the same folder.

```
lessons/objects/
  lesson.js          the steps, the texts, what is measured
  telescope.js       real Worker code
  wrangler.jsonc     real settings
```

And one line in `src/content/curriculum.js`: its place on the way, its title, one sentence, minutes, products, and which lessons make it easier.

## The shape

People **feel** a problem before it has a name. They **fix** it, in real code or real settings. They see what it **costs**, in time or money. Then they **break** it once more, to know where the idea ends. Three to five steps, about eight minutes.

Before a run, they guess. A wrong guess and then the real number is what stays in the memory, so the wrong options should be what a clever person believes.

At the end: one sentence to keep, when to use it, when not, the numbers with their sources, two or three questions, and something to say to Claude Code about one's own project.

## A step

```js
{
  title: 'One desk, one clerk',
  text: `What happens, in a few short paragraphs. Words in [[double brackets]] have an explanation
in src/content/glossary.js. A number with a source: [^do.rate].`,

  // The files, from now on. The solution of each step stays for the next ones.
  files: { 'src/index.js': 'telescope.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  open: ['src/index.js'],          // can be changed
  show: ['src/index.js'],          // can be seen

  scene: ({ k, files }) => ({ … }),   // who comes, and what else is on the planet
  views: ['lanes', 'answers', 'logs'],
  read: (r) => [['Have 22:00', String(…)]],   // two to four numbers under the picture
  tell: (v) => 'got the hour',     // one word for each answer
  after: 'What we have seen.',     // or (r, k) => a text with numbers from the run
}
```

And one of these, or none:

| | What the learner does | Fields |
|---|---|---|
| `guess` | guesses, then runs | `ask`, `options`, `right` (a number, or `(r) => number`), `why: (r) => text` |
| `goal` | changes code, settings or knobs until it is reached | `say`, `test: (r, k, files) => true or a sentence`, `met` |
| `break` | looks for a setting in which a claim is wrong | `claim`, `broken: (r, k) => boolean`, `because` |
| `choose` | decides something that has no single right answer | `ask`, `options: [{ say, good: true / 'almost', why }]` |
| `sort` | puts things where they belong | `bins`, `items: [{ say, best, also, why }]` |

With `goal`, there is also `hints` (each one says more than the one before) and `answer`:

```js
answer: { 'src/index.js': [['the old text, which is there exactly once', 'the new text']] }
```

**Knobs** turn a number: `{ id: 'pause', label: 'Greta comes after Kenji by', values: [1, 5, 9, 15], value: 1, unit: 's' }`. In the scene it is `k.pause`. With `file` and `at` (a regular expression), a knob changes a line in a file, and people see which one. The step begins with the `value` of the knob in this line. If a goal is reached with knobs, `best` says how.

## The test of a goal

It looks at what has happened, never at the code. `r.visits.every((v) => v.ms < 400)`, and not “does the file contain `Promise.all`”. So every good solution counts, also one that we have not thought of. If it is not reached, it gives back a sentence that helps: who had which problem. “One night has 61 guests, for 60 seats.”

Try to reach your own goal with a bad trick, for example by answering everything with status 200. If that works, the test is missing something.

## The scene

What `run()` in `src/sim/run.js` takes. The most common parts:

| | |
|---|---|
| `people` | `[{ from: 'tokyo', name: 'Kenji', at: 500, path: '/' }]`, or with `do: async (v) => { await v.get('/a'); await v.post('/b', { … }); }`. Or a function that gets a dice, for crowds. `oneEach`, `crowd` and more are in `lessons/kit.js` |
| `server` | your own server on the mountain: `{ ms, hands, uplink, handle: (request) => new Response(…) }`, or `null` |
| `zone` | `records`, `ssl`, `rulesets`. If there is a `zone.tf`, it comes from there. `warm: true`: the name is already known everywhere, which makes the picture calmer |
| `resources` | what is already there: `d1: { shop: { location: 'weur', schema: '…' } }`, `r2`, `kv`, `queues`, `internet` (other companies) |
| `during` | what the people who run it do meanwhile: `[{ at: 5000, do: (w) => w.deploy({ … }) }]` |
| `stranger` | a visitor that wants to get in, with a notebook. See `src/sim/stranger.js` |
| `month` | how many times this happens in a month, for the bill |

The result is plain data. `r.visits` has for each visit who, from where, when, how long, the status, the body, who answered, and `spans`: every piece of time, with what it was used for. There is also `r.things` (objects and where they stand), `r.jobs`, `r.logs`, `r.servers`, `r.bill`. `node tools/try.mjs <lesson>` prints what matters.

The same scene always gives the same result. There is a dice, and it always falls the same way.

## The pictures

`planet` the globe with all journeys · `journey` where the time of one visit goes · `answers` one line for each visit · `spread` many waiting times at once · `lanes` who waits for whom · `rows` what a database has looked at · `load` how busy the server is · `gates` which rule stopped whom · `bill` · `logs` · `plan` what Terraform would do · `notebook` what the stranger has written down. There are more, for single lessons, in `src/ui/views/`. Two or three for each step are enough. The first one is open.

## Words

- Short sentences. One idea in each. Somebody reads this in their second language, after work.
- Names and places instead of “a user”. Everybody at the observatory has a name, and the same names come again.
- A picture from normal life, if it is right to the end. If it is not, leave it.
- What a product is not good for belongs into the lesson about it.
- No long dashes, no words in capital letters, no exclamation marks. Nothing is “simple” or “easy”.
- Every number that was not measured by the run has a source.

## Is it right?

```sh
node tools/try.mjs objects                              # read it once as a whole
LESSON=objects node --test test/lessons-1.test.mjs      # does everything run, and can the goal be reached?
npm test
```

And if code or settings are new, let the real thing look at them. This needs a few packages from npm, and no account:

```sh
WRANGLER=…/wrangler.js node tools/real/lessons.mjs objects     # would it deploy?
MIRROR=… TERRAFORM=… node tools/real/terraform.mjs rules       # would Terraform take it?
MINIFLARE=… node tools/real/compare.mjs                        # does the planet do the same as Cloudflare's runtime?
```

Then do the lesson yourself on the page, with the keyboard, and once at the width of a phone.
