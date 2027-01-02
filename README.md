![A dark globe made of dots. A long orange line leads from Berlin to a small observatory in Chile. Below it, two bars race: straight to the server, and through Cloudflare, which has already arrived after 42 milliseconds.](docs/pictures/poster.webp)

# Antipode

**Learn Cloudflare by running a small observatory on a simulated planet.** You change real Worker code, real `wrangler.jsonc` and real Terraform. Then the planet turns, people all over the world open your site, and you see what your change did to them: who waited, for what, what it cost, and who got in who should not.

It begins with “what is a server?” and ends with a night when everything happens at once. You need no account and no knowledge of Cloudflare.

![Somebody changes one word in a cache rule and presses “Deploy to the planet”. Before, all 43 requests went to one server on a mountain and the slowest took sixteen seconds. Now 80 percent of the photos come from a cache nearby.](docs/pictures/film.gif)

## Start

You need [Node.js](https://nodejs.org) 22.13 or newer. The packages are for the page. The simulator, the lessons and the command line work without them.

```sh
git clone https://github.com/enqop/antipode
cd antipode
npm install
npm start          # http://localhost:4173
```

## What it is like

Quieto is an observatory in the Atacama desert. Its website runs on one computer on a mountain, at the end of a thin cable. Then a photo becomes famous.

Each of the 51 lessons begins with something that goes wrong there. You **feel** the problem first, before it has a name. You **fix** it in the real file. You see what it **costs**. And then you try to **break** it again, because that is how you learn where an idea ends. A lesson takes about eight minutes, all of them about seven hours, and you can begin anywhere.

| | |
|---|---|
| ![A search in a database lights up two hundred thousand rows](docs/pictures/database.webp) | ![A timeline: the dome is open, a workflow takes pictures, and one step has failed](docs/pictures/workflow.webp) |
| **A search that reads 200,000 rows** to find one star, and the one line of SQL that repairs it. | **A night of work** that waits when clouds come, and closes the dome at the end, whatever happens. |
| ![Three doors of an attacker, two of them still open, and a list of things that you can do in an order that you choose](docs/pictures/inside.webp) | ![Eight ways into a site, and eight switches for eight walls](docs/pictures/security.webp) |
| **Somebody is inside.** It is 02:45, there are two of you, and the order is yours. | **One stranger, eight walls.** Build one, and the whole night happens again. |

![The way of a request as stops on a line: from a visitor through domains, security, rules, code and cache to your server. A yellow line leads from the code down to the database.](docs/pictures/atlas.webp)

**The Atlas** shows where 143 Cloudflare products stand on the way of a request. Follow a photo, a page or an attack through it, and press a stop to see its products.

<details>
<summary><b>All 51 lessons</b></summary>

**The site is far away**

- **One server on a mountain.** What happens between a click and a page, and why distance matters more than speed.
- **The phone book.** How a name becomes an address, and what goes wrong when you move. *DNS*
- **Someone nearby.** What changes when visitors talk to a computer in their own city. *Network*
- **A private conversation.** What the lock in the browser promises, and the loop that breaks so many sites. *SSL/TLS*

**Copies nearby**

- **The photo everyone wants.** A full line to the mountain, and one setting that empties it. *CDN*
- **How long is it true?** Fresh or fast: choosing how old an answer may be. *CDN, Cache Rules*
- **A cache for the caches.** Three hundred cities ask the same question. Your server should hear it once. *Tiered Cache, Cache Reserve*

**Code everywhere**

- **Good evening, Tokyo.** Your first program that runs in every city. *Workers*
- **The counter that forgets.** Why a Worker cannot remember, and what that is good for. *Workers*
- **Waiting is free.** Ten milliseconds of thinking, and as much waiting as you like. *Workers*
- **Close to whom?** Near the visitor or near the data: it depends on who talks more. *Smart Placement*
- **The parts that never change.** Pages, pictures and styles that cost nothing to serve. *Static Assets, Pages*

**Remembering things**

- **Fast to read, slow to change.** Settings that every city can read at once. *KV*
- **Forty terabytes of sky.** A place for files, and the bill you do not get. *R2*
- **A question for a database.** Two hundred thousand stars, and how not to look at all of them. *D1*
- **Copies that lag behind.** Reading nearby without missing your own changes. *D1*
- **One telescope, two bookings.** When everybody has to agree on one thing. *Durable Objects*
- **Watching together.** Connections that stay open, and sleep when nobody speaks. *Durable Objects, WebSockets*
- **The database you already have.** Bring your own Postgres, without saying hello every time. *Hyperdrive*
- **Where does it belong?** Eight things to store, and the reasons for each choice. *KV, R2, D1, Durable Objects*

**Work that takes time**

- **Answer now, work later.** A line for the work, and what happens when a message comes twice. *Queues*
- **A long night.** A program that survives a power cut at three in the morning. *Workflows*
- **Every night at sunset.** Work that starts by itself. *Cron Triggers*

**Who gets in**

- **Knocking on every door.** Strangers try your locks all night. Write the rule that stops them and nobody else. *WAF, Custom Rules*
- **Too much of a good thing.** A school, a broken script, and a fair limit. *Rate Limiting*
- **A hundred thousand strangers.** When too many come at once, on purpose. *DDoS Protection, Bot Management, Turnstile*
- **A server without a door.** How to be reachable without being open. *Tunnel*
- **Who are you?** A login in front of the control room, without touching the control room. *Access, Zero Trust*

**Machines that read**

- **Ask the sky.** A language model behind one line of code, and what a question costs. *Workers AI*
- **Knowing before speaking.** Search by meaning, so that the model answers from your own notes. *Vectorize, AI Search*
- **A bill that surprises nobody.** Every question to every model through one counter. *AI Gateway*
- **Let it decide.** A program that chooses its next step, and the walls around it. *Agents, Durable Objects*

**Running it for real**

- **Friday evening.** Give the new version to one visitor in ten first. *Workers Versions*
- **Settings in a file.** Changes that can be read, reviewed and undone. *Terraform*
- **Something is slow.** From a complaint to the line of code. *Workers Observability, Analytics Engine*
- **The power goes out.** What still works when the mountain does not. *Load Balancing, Health Checks*
- **What it costs.** Three designs for the same site, and three bills. *Pricing*
- **The night of the comet.** Everything at once. You decide.

**The stranger**

- **Nobody is interested in us.** Why every small site is visited now, and what they look for first. *WAF*
- **Every answer is a hint.** An error message is a manual, for a program that can read. *Workers, Workers Observability*
- **The door nobody remembers.** Test addresses, previews and old names: the same house, without the lock. *Workers, Access, Tunnel*
- **Your number plus one.** The most common hole of all, and no firewall can see it. *Workers, D1, API Shield*
- **The right password, the wrong person.** What to do when somebody comes in through the front door with a stolen key. *Leaked Credentials Checks, Turnstile*
- **It sounds like Inés.** Letters, voices and login pages that look right. And what cannot be copied. *Email Routing, DMARC Management, Access*
- **The key under the mat.** Keys for machines: small, short-lived, or none at all. *API Tokens, Secrets Store*
- **The letter that gives orders.** A model that reads strangers’ mail, knows secrets and can write. Two of these are enough. *AI Gateway, Agents*
- **A passenger in the parcel.** Code from other people, and what it may touch. *Workers Builds, Page Shield*
- **Before the patch.** Four hours between the news and the knock on your door. *WAF, Managed Rules*
- **The quiet one.** Finding one careful visitor in the log of a busy night. *Workers Observability, Cron Triggers*
- **Somebody is inside.** The first hour, in the right order. *Audit Logs, API Tokens*
- **The night of the stranger.** Everything it knows, against everything you have built.

</details>

Do you prefer your own editor? The lessons also work in a terminal. Type these in the folder of Antipode:

```sh
node bin/antipode.mjs lesson                 # all lessons, and with a name, one of them: lesson cache
node bin/antipode.mjs start cache            # puts the files of the first exercise into my/cache
node bin/antipode.mjs check my/cache         # is the goal reached?
node bin/antipode.mjs hint my/cache          # a hint, and with each call the next one
node bin/antipode.mjs answer my/cache        # the solution
node bin/antipode.mjs next my/cache          # the next step. What you wrote is kept, under another name
```

If you type `npm link` once, the short form `antipode lesson` works in every folder.

And when you do not need a lesson:

- **The night shift.** 12 people call and say what they see. Nobody tells you which lesson it belongs to. Find out what is wrong, and repair it in the code.
- **Atlas.** 143 things that Cloudflare offers, in plain words: what it is, when you would want it, what it replaces, and when to leave it alone.
- **Errors.** You see “522” on your screen, and people are waiting. Cause it here on purpose, see what happens, and how it is repaired. 18 of them, short answers for 15 more, and a message for your hoster if somebody else runs the server.
- **Security.** What can happen to a site today: 28 things, what stops each of them, and a `THREATS.md` for your own project.
- **Playground.** An empty planet. Write down who comes and what goes wrong, one sentence a line, and send somebody the link.

## The stranger

Attacks have changed. The one who knocks is often a program with a language model: it reads your answers, draws conclusions, tries again, and costs almost nothing. So 13 lessons are about it. You see your own site with its eyes, read the notebook in which it writes what it has learned, close what it found, and build a site in which one missing wall is not the end.

Many of the most important walls are not products. No firewall can know that ticket 4,112 belongs to somebody else. The lessons say so.

The stranger exists on this planet only. Nothing here can be pointed at a real address.

## Your own project

The same planet takes any Worker project. The command line reads its `wrangler.jsonc`, its code and its Terraform, and plays a night that you write down:

```
# night.txt
0s to 60s, 200 people from everywhere open /
at 10s, Ana from Santiago posts {"seat": 7} to /book
at 10s, Kenji from Tokyo posts {"seat": 7} to /book
at 30s, D1 breaks
at 50s, D1 comes back
```

```sh
node bin/antipode.mjs run ../my-project         # who waited, for what, what broke, what a month like this costs
node bin/antipode.mjs stranger ../my-project    # somebody tries to get in
node bin/antipode.mjs price d1.read=40B r2.gb=500
node bin/antipode.mjs find 1101                 # an error, a product, a limit, a word
```

It is quick, it always gives the same result, and it says what it had to leave out. It is good for comparing two designs. It is not a load test.

## Somebody to ask

If you use [Claude Code](https://code.claude.com), open it in this folder and just ask. It has the planet as a tool, so it does not only have opinions: it runs your code with visitors from all over the world, and shows you the second in which two people got the same seat.

| | |
|---|---|
| `/mentor` | Teaches one idea at a time, with your questions |
| `/architect` | Designs something, or judges a design: where each piece of data lives, what it costs at three sizes, what breaks first |
| `/break-it` | Finds out how your project breaks, before your users do |
| `/in-my-code` | Looks for what you have just learned in your own project |
| `/threat-model` | Writes `THREATS.md` with you |
| `/on-call` | Helps when it is broken right now, or practises such a night |
| `/ship` | Puts it on a real account, and you know before each step what will happen |
| `/whats-new` | What has changed at Cloudflare, and what that means for you |
| `/new-lesson` | Makes a lesson, for example from an incident of your team |

In your own project, the same comes as a plugin:

```
/plugin marketplace add enqop/antipode
/plugin install antipode-lessons@antipode
```

[How the mentor is made, and why](docs/mentor.md): goals instead of steps, reasons instead of commands, one good tool, and one real border in front of your account.

## A project to take away

[`labs/comet`](labs/comet) is the last lesson as a real project: sixty seats, a comet that comes once in 80,000 years, and everybody wants one. TypeScript, a Durable Object, a queue, email, Turnstile, Access, Terraform, 23 tests in Cloudflare's own runtime, the decisions behind it, a runbook and a threat model. It runs on the free plan.

## Is it true?

A simulator that is wrong teaches wrong things. So:

- **Your code really runs**, against bindings that behave like Cloudflare's. 161 small programs were given to the planet and to [workerd](https://github.com/cloudflare/workerd), the runtime that Cloudflare uses. 158 answers are the same, and the other three are [explained](tools/real/different.mjs).
- **The settings are real.** All 161 states of the projects in the lessons went through `wrangler deploy --dry-run`, and all 65 sets of Terraform files through `terraform validate`.
- **139 prices, limits and rules** have the sentence in Cloudflare's documentation next to them, last compared on 30 December 2026. `npm run facts` compares them again.
- **What is simplified is written down**: [How honest is it?](docs/how-honest.md) Distances are right, but real networks are less regular. The language model is a set of rules, so that a lesson about it is not a matter of luck.

## What leaves your computer

Nothing. The page has no analytics, no cookies and no account. Your code runs in your browser, your progress stays in your browser, and a link to a night in the playground contains the night itself. The page is not allowed to talk to any other address, not even by mistake: that is in [`_headers`](public/_headers), and the built page says it too.

Three things around it do talk to others, and only if you use them. `npm run facts` reads Cloudflare's documentation on GitHub. Claude Code sends your conversation to Anthropic, as it always does, and its questions about the documentation to Cloudflare's documentation server. And in `labs/comet`, `npm install` and Wrangler are the real tools.

## Put it online

The page is a folder of files, so it can live anywhere. On Cloudflare it costs nothing:

```sh
npm run build
npx wrangler deploy
```

On GitHub Pages it costs nothing either. In the settings of your repository, under Pages, choose GitHub Actions as the source. From then on, [every change on `main`](.github/workflows/pages.yml) is tested and put online. GitHub does not send the rules in `_headers`, so the page brings them along. One is missing there: another site can show the page in a frame.

If you know the address already, say it when you build: `SITE_URL=https://example.com npm run build`. Then chats and social networks can show a picture next to your link. Without it, everything else works.

What that does is the lesson “The parts that never change”. The licenses of everything that goes out with the page are in `licenses.txt`, next to it.

## Help

Found something that is wrong, or that you did not understand? Both are bugs. [CONTRIBUTING.md](CONTRIBUTING.md) says how to change a lesson, add one, or repair a number that has changed.

Antipode is an independent project. It is not made, endorsed or checked by Cloudflare. The names of the products belong to their owners. [MIT license](LICENSE). The database is [SQLite](vendor/sqlite.LICENSE), the map is from [Natural Earth](https://www.naturalearthdata.com), and the look is the theme Onyx of the design system [Livery](https://github.com/enqop/livery), with the typefaces Mona Sans and Commit Mono.

*The antipode is the point on exactly the other side of the planet. For this observatory in Chile it is in the south of China, 20,000 kilometers away. Light in a cable needs a tenth of a second to get there, and nobody can make it faster. Everything here is about not having to go that far.*
