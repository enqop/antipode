# How honest is it?

A simulator that is wrong teaches wrong things, and it does so with nice pictures. This page says what is real here, what is calculated, and what is invented. The short version is on the page itself, under [Facts](../src/content/honest.js), and `lenticular help honest` prints it.

## What is the real thing

**Your code runs.** Worker code is executed, by the JavaScript of your browser or of Node.js, with `Request`, `Response`, `HTMLRewriter`, `crypto` and the bindings around it. We have written those bindings ourselves, so the question is whether they do the same as Cloudflare's. `tools/real/compare.mjs` gives 146 small programs to [workerd](https://github.com/cloudflare/workerd), the open runtime of Cloudflare, and to the planet, and compares each answer. 143 are the same. The other three are listed in `tools/real/different.mjs`, with the reasons.

**The settings are real.** Every `wrangler.jsonc` in the lessons went through `wrangler deploy --dry-run`, and every Terraform file through `terraform validate` with Cloudflare's own provider.

**The databases are SQLite**, compiled for the browser. That is also what D1 and Durable Objects use.

**Prices, limits and defaults** are in `facts/facts.js`, with the sentence from the documentation next to each. The simulator reads the same list. `npm run facts` checks whether the sentences are still there.

## What is calculated

### Distance

The time for a journey is 1.6 milliseconds for each 100 kilometers there and back, plus one. Light in glass would need 1.0, but cables do not go straight. This is how it compares with what [Cal Paterson measured from London](https://calpaterson.com/latency.html):

| From London to | Here | Measured |
|---|---|---|
| New York | 90 ms | 71 ms |
| Cairo | 57 ms | 60 ms |
| Istanbul | 41 ms | 60 ms |
| Lagos | 81 ms | 99 ms |
| Lima | 164 ms | 162 ms |
| Bogotá | 137 ms | 160 ms |
| São Paulo | 153 ms | 193 ms |
| Buenos Aires | 179 ms | 220 ms |
| Jakarta | 188 ms | 194 ms |
| Bangkok | 153 ms | 213 ms |
| Hong Kong | 155 ms | 221 ms |
| Tokyo | 154 ms | 239 ms |
| Mumbai | 116 ms | 190 ms |
| Seoul | 143 ms | 269 ms |

So we are too kind, by about a fifth on average, and most of all between Europe and Asia, where the cables make a long detour. The order of things is right. Also, every journey here takes the same time, each time. On the real Internet, one in a hundred takes far longer, and nobody can say which.

Which data center answers is decided by networks and contracts, and not by the map. Here it is always the nearest of 49. In reality there are more than 300, and your neighbour may be sent somewhere else than you.

### Work

Nobody publishes how long a lookup in a cache takes, or the start of a program. So these are ours: round numbers, chosen to be plausible, all in `src/sim/numbers.js`.

| | |
|---|---|
| A Worker that does nearly nothing | 1 ms of processor time |
| Starting it where it was not running | 5 ms |
| One turn of a loop | 20 nanoseconds |
| Hashing a megabyte | 4 ms |
| A read from the cache, or from KV when the value is near | 1 to 2 ms |
| The central stores of KV, beyond the journey | 8 ms |
| R2, beyond the journey | 20 ms |
| D1: a query, each row that is read, each row that is written | 0.3 ms, 0.0005 ms, 0.4 ms |
| A copy of D1 is behind by | 400 ms |
| A Durable Object, for each request | 1 ms of its processor |
| A write in an object, until it is safe elsewhere | 8 ms |
| A program that nobody calls loses its memory after | 60 seconds |

Processor time is estimated from what the code does: turns of loops, bytes, hashes. Your own computer is not measured, because then a lesson would come out differently on each one.

### Rows

What D1 has read is counted by reading SQLite's own plan for the query: a scan is the whole table, a search is what fits. For one table, that is exact in our comparisons. For joins over several tables it is an estimate, in the right order of magnitude.

### Money

One month, on the paid plan, with what is included. No taxes, no contracts. If a lesson says “this is one day of a month with ten million visits”, the bill multiplies what the few visits have used. Things that grow in between, such as a table, do not grow in this calculation.

## What is invented

**The language models.** There is no model. There are rules, which look for words and put sentences together. They make things up when they do not know something, they follow orders in a letter, they cost what their words cost. All of that is what real ones do, but these do it at the same moment each time, so that a lesson can be built on it. The guard that looks for hidden orders is a dice that is right in 95 of 100 cases. How good real guards are changes every month.

**Search by meaning** works with lists of related words, and vectors with few numbers. Real ones have hundreds, and see relations that nobody has written down.

**The stranger** follows rules as well. It reads pages, forms, error messages and public lists, writes a notebook, and decides by it what to try next. Real attackers with models have more ideas. So if it finds something, that is a finding. If it finds nothing, that is no proof. What an attack costs, and how many hours it takes, are assumptions from the reports that are linked in the lessons.

**The firewall** knows some typical patterns for each kind of attack. Cloudflare's knows thousands, and scores are calculated by models that nobody outside has seen. We also show managed rules on the free plan that stop the best known tricks, which is roughly what the free set does. Your own rules, however, are read and applied word by word.

**Floods** are found after three seconds, when more than forty requests a second look the same, counted over all cities. Cloudflare says “within seconds”, and does not say how.

**Outages.** Cloudflare's products do not break on command. When a night says “D1 breaks”, each query fails after the usual journey, with a message that we have written. What is in the cache of a city stays there, for KV as well.

**A few small worlds** around it: a mail system with SPF, DKIM and DMARC, a registry for packages, a computer that builds, the API of the account with its tokens. They know what the lessons need, and not more. Signatures are really calculated and checked. The packages in them do not exist outside.

**Delays that would be boring** are shorter, or are said and not shown: a new certificate, a name server that moves, a report that comes the next day.

## Where it is stricter or more patient than the real thing

- The network of Cloudflare refuses more than 100,000 rounds of PBKDF2. The runtime on your own computer does not. We do what the network does.
- `HTMLRewriter` knows simple selectors: names, classes, ids, attributes, and one inside of the other.
- Work that nobody waits for is stopped at the end of the answer, always. The real runtime sometimes lets it through. That is why this mistake is so hard to find there.
- Browsers here read HTML with patterns, not with a real parser. A page that is very unusual looks different to them.

## In your own project

`lenticular run` says at the end what it had to leave out or invent: bindings that it does not know, secrets, other companies that your code calls. Read that part. The numbers are good for comparing: before and after, one design and the other. They are not a load test. If a number matters, measure it on Cloudflare. A Worker that measures itself is made in ten minutes.

If you find something that behaves differently and is not on this page, that is a bug, and we would like to know.
