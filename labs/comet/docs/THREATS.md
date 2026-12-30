# What can happen to the comet

This page is for everybody who works on this project, and for every assistant that writes code here. Read it before you add a page, a key, a tool or a package.

Made with `/threat-model` from Lenticular. Last looked at: 30 December 2026.

## What we have

- Sixty seats that are worth more tonight than they cost.
- Names and email addresses of up to sixty people, for a month.
- A page for the team, with all of these on it.
- An account at Cloudflare, with keys to all of the above.

## What we have decided

- One object decides about seats. Nothing else writes to its table.
- Outside, every “no” is one sentence. The reason goes into the log. No names and no addresses go into the log.
- The office answers like a page that does not exist, until the pass is checked. Here, and not only in front of it.
- No packages in the program. A new one needs a reason in `DECISIONS.md`.
- A new key says what it opens, from where, and until when.

## What can happen

**Somebody buys all the seats, with a program.** Turnstile, four seats for one booking, five tries in a minute, and a rule in front of it all. `test/seats.test.ts`
It is still possible with many people and many addresses. We accept that: the list at the door shows it, and seats can be given back by hand.

**Two people get the same seat.** One object, one thing at a time, and the question “is there enough left?”. `test/seats.test.ts`

**Somebody reads who is coming.** The only way to a name is the office. A code from a letter shows nothing, it can only give the seat back. `test/office.test.ts`

**Somebody gives back the seat of somebody else.** The code is 122 random bits, and it is only in the letter. Whoever reads the letter can do it. We accept that.

**A name with a program in it.** Names are shown in the office. They are written as text, and this page may not run any script at all. `test/office.test.ts`

**A side door.** `workers.dev` is switched off as soon as there is a domain. Test versions are behind Access. And if one of them is forgotten: the office is still closed, because the program checks the pass.

**Words that become a question.** Every value goes into SQL with a `?`. There is no other way in the code.

**An error that explains itself.** One place catches all errors, writes them down, and says one sentence.

**A key in public.** `.dev.vars` and `*.tfvars` are in `.gitignore`. The token for Terraform can only change this zone, and is not on the build computer.
Open: Terraform writes the Turnstile secret into its state file. Keep the state in a place that only you can read.

**A package that is not what it says.** None in the program. `package-lock.json` is checked in, and the build uses `npm ci`.

**Nobody notices.** `wrangler tail` shows errors tonight. Open: an alarm when more than ten bookings a minute fail. After the first evening we know what normal is.

## What we know and accept

- A second letter, once in a while. Since the beginning. Harmless.
- Without a domain, `workers.dev` is the front door, and the rules in `infra/` do nothing. For trying it out only.
