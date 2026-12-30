# The comet

One evening, sixty seats next to the big telescope, and a whole planet that wants to look. This is the last lesson of Lenticular as a real project: small enough to read in half an hour, and finished enough to put online.

![The page: a comet over a dark mountain, and the number of seats left](../../assets/comet.png)

```sh
npm install
npm test                              # sells the last seat, again and again
cp .dev.vars.example .dev.vars
npx wrangler dev                      # http://localhost:8787
```

Everything here runs on Cloudflare's free plan, and first of all on your own computer. No account is needed for the lines above.

## See what it does before anybody comes

From the root of the repository:

```sh
node bin/lenticular.mjs run labs/comet
node bin/lenticular.mjs stranger labs/comet --form /api/book --try /office
```

The first one plays the evening from [night.txt](night.txt): 120 people, a robot, and a queue that breaks in the middle of it. Change a sentence in it, or a line in `src/`, and play it again.

## What is where

| | |
|---|---|
| `public/` | The page. Static files, so they are free and close to everybody |
| `src/index.ts` | Which address does what. The cheap questions come first |
| `src/evening.ts` | The one object that counts the seats. Start reading here |
| `src/door.ts` | Asks Turnstile if there is a person |
| `src/mail.ts` | Takes letters out of the queue, and sends each of them once |
| `src/office.ts` | The list for the door, behind Access, with the signature checked |
| `src/sky.ts` | Draws what the telescope sees |
| `test/` | 23 tests, at the places where things break |
| `infra/` | Terraform for everything around the program |
| `docs/DECISIONS.md` | Why it is like this, and what else was possible |
| `docs/THREATS.md` | What can happen to it, and what is done about each of them |
| `docs/RUNBOOK.md` | What to do when something is wrong tonight |

## Put it online

You need a Cloudflare account. The free one is enough.

```sh
npx wrangler login
npx wrangler queues create comet-mail
npx wrangler queues create comet-mail-lost
npx wrangler secret put TURNSTILE_SECRET     # for a first try: 1x0000000000000000000000000000000AA
npm run deploy
```

It has an address under `workers.dev` now. With the test keys, everybody is a person, robots too. That is fine for an afternoon, and not for the evening.

**With a domain of your own**, take the lines with `routes` and `workers_dev` in `wrangler.jsonc`, deploy, and then:

```sh
cd infra
export CLOUDFLARE_API_TOKEN=…                # what it may do is written in main.tf
terraform init
terraform plan -out tfplan                   # read it. Nothing has happened yet
terraform apply tfplan
```

It prints two values for `vars`, and a secret. Put them in, deploy again, and the office has a door and a doorman.

**Real letters** need Email Sending on your domain, which is part of the paid plan if you write to anybody but yourself. Then take the line with `send_email`, and change the sender in `src/mail.ts`.

**Take it away again:** `npx wrangler delete`, both queues with `npx wrangler queues delete`, and `terraform destroy`.

## Things to build on it

- A waiting list. When a seat comes back, the first in the line gets a letter and ten minutes.
- A second evening. What has to change, and what does not? (Look for the word `comet`.)
- A reminder an hour before. There is an alarm already. Can it do two things?
- The number of people who are looking at the page right now. What does that cost with 5,000?

In Claude Code, `/mentor` goes through any of them with you, and `/break-it labs/comet` looks for what I have missed.
