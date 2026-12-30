# Why it is like this

For each decision: what was chosen, what else was possible, and when it would be right to choose again.

## One Durable Object counts the seats

Sixty seats, and more people than that in the same second. Somebody has to decide, and it can only be one.

- **KV** would sell some seats several times. A change needs up to a minute to be known everywhere.
- **D1** could do it, with one careful statement: `INSERT … SELECT … WHERE (SELECT sum(seats) …) + ? <= 60`. For a shop with a thousand products I would take it. Here, the object also holds the open lines to the browsers, and has the alarm for the letters.
- One object can do some hundreds of bookings in a second. **Choose again** at several thousand people a second, or with many evenings at once. The second is easy: one object for each evening.

## The letter is a line in the same table

A booking and its letter are written in the same moment, by the same object. Then an alarm puts the letter into the queue. If the queue is down, the alarm tries again.

- Sending to the queue from the Worker, right after the booking, would be simpler. And once in a while somebody would have a seat and no letter, because between the two lines something broke.
- Without the queue, the object would wait for the mail service, and everybody who wants a seat would wait behind it.

## Every message may come twice

Queues promise “at least once”. So the consumer asks the object first whether the letter was sent. One gap remains: if the program stops between sending and writing it down, there are two letters. A second letter does no harm. No letter would.

## A wish has a name

The browser gives each wish a number, before it asks. If the answer gets lost and somebody presses the button again, the number is the same, and so is the ticket.

## If Turnstile does not answer, nobody gets in

It could also be the other way round. Then a robot would only have to wait for a bad moment. For a newsletter I would let everybody in. For sixty seats, no.

## The office checks the signature itself

Access already stands in front of it. But the program has other addresses, some day, by mistake: `workers.dev`, a test version, a second route. The check is twenty lines, and it makes the mistake harmless. Without settings, there is no office at all.

## Two counters for speed

The rule in `infra/` works before the program starts, so it costs nothing. The free plan allows ten seconds. The one in `wrangler.jsonc` counts for a minute, and it is there even without a domain. Both count for each data center separately, so they are a brake and not a lock.

## After a month, everything is deleted

Nobody needs to know in spring who saw the comet in winter. What is gone cannot be stolen, and nobody has to explain it.

## No packages

The program has none. It needs two hundred lines, and each package would bring people into the house whom we do not know. The tools for building and testing are in `devDependencies`, and nothing of them is deployed.
