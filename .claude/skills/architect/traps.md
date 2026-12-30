# What goes wrong on Cloudflare, again and again

How it looks in code, what happens then, and what to do. The word at the end is the lesson in which it can be seen. Limits and prices are in `lenticular find`, with their sources. This list says what to look for.

## In the program

- **A variable outside of the handler** (`let count = 0`, a cache in a `Map`, “the current user”). It exists once for each isolate, in each city, and disappears whenever it likes. Two visitors can also share it at the same moment, so one can see what belongs to the other. Only for things that never change. `isolates`
- **A promise that nobody waits for** (`log(x);`, `env.KV.put(…);`). It is stopped when the answer is out. `await` it, or give it to `ctx.waitUntil()`, which has 30 seconds. What must not be lost belongs into a queue. `cpu`, `queues`
- **One `await` after the other** for things that do not need each other. Each costs a trip. `Promise.all`, or `batch()` for D1. `cpu`
- **A question to the database in a loop.** With the data on another continent, twenty questions are twenty journeys. One question with `IN` or `JOIN`, or move the program to the data with `placement`. `placement`
- **`fetch()` to somebody else without a time limit.** If they do not answer, your visitors wait as long as they do. `AbortSignal.timeout(2000)`, and something to show instead. `failover`
- **A body that is read twice,** or read as a whole although it is only passed on. The first is an error, the second fills 128 MB that all visitors of the isolate share. Pass on the stream. `r2`
- **More than six calls at once.** The seventh waits until one of them has begun to answer. No error, only slow. `cpu`
- **`Date.now()` to measure your own code.** The clock stands still while the program computes. Look at the CPU time in the logs instead. `observe`

## Stores

- **KV as a counter, a lock, or a shopping cart.** Read, add one, write: two at once make one. A change also takes a minute until it is seen elsewhere, “it is not there” is remembered as well, and one key takes one write a second. For counting: a Durable Object, or `UPDATE … SET n = n + 1` in D1. `kv`, `objects`
- **`list()` in every request,** in KV or R2. It is slow and has the price of a write. Keep the list somewhere. `kv`, `r2`
- **Read, decide, then write, in D1.** Between the two, somebody else has read as well. Put the condition into the writing: `UPDATE … WHERE seats >= ?`, then look at `meta.changes`. A `UNIQUE` index helps too. `objects`
- **A `WHERE` without an index, `LIKE '%word%'`, `ORDER BY` on a big table, `count(*)`.** You pay for every row that is looked at, and everybody waits. `EXPLAIN QUERY PLAN` says `SCAN` if it is so. `d1`
- **Too many indexes** on a table that is written all the time. Each one is one more row to pay. `d1`
- **Read replicas switched on, and no session in the code.** Then nobody uses them. And with a session, take the bookmark along, or somebody does not see what they have just written. `replicas`
- **One Durable Object for everything.** It does one thing at a time, for the whole planet. One object for each thing that has to agree with itself: for each room, each document, each evening. `objects`
- **An object that is first asked for by a robot in Warsaw.** It is made there and stays there. Give a `locationHint` if you know better. `objects`
- **`await fetch(…)` in the middle of a method of an object.** While it waits, the next request comes in and sees something half done. Change first, then call, or look again afterwards. `objects`
- **Something only in `this`,** in a Durable Object. It is gone after ten quiet seconds. `ctx.storage` stays. `live`
- **`ws.accept()` or `setInterval` in an object.** It never sleeps, and time awake is what costs. `ctx.acceptWebSocket()`, and an alarm. `live`
- **Hyperdrive's cache for a balance or a stock.** It answers up to a minute old, and writing does not empty it. A second configuration without cache, for exactly these questions. `hyperdrive`
- **R2 through a Worker, for public files.** A custom domain on the bucket can be cached, and starts no program. `r2`

## Cache

- **HTML and JSON are not cached** unless a rule says so. The header alone is not enough. `cache`
- **`cache-control: public` on something with a name in it.** The next visitor gets the page of the one before. Whatever depends on who asks: `private` or `no-store`. And nothing with `Set-Cookie`. `stale`
- **A key with too much in it** (`?utm_source=…`, a query in random order). Everybody gets a copy of their own, and the server hears everything. `tiers`
- **A Worker in front of the cache.** It runs first, always, and costs a request for each visit. Pictures and pages as static files do not. `assets`
- **`caches.default` as one common memory.** It is one for each data center. `isolates`
- **Purging everything after each deployment.** For a minute your server is alone with the planet. Files with a hash in the name never need it. `stale`, `deploys`

## Work for later

- **A consumer that cannot stand the same message twice.** It will come twice. Give the work a number, and write down that it is done, in the same moment as the work. `queues`
- **Save, then send to the queue,** as two steps. Once in a while only the first happens. An outbox: one table, one transaction, and an alarm that sends. `queues`, `capstone`
- **One bad message in a batch.** All of them come back. `message.ack()` for each that is done. And without a dead letter queue, a message that always fails is deleted in the end. `queues`
- **Things outside of `step.do()` in a workflow.** They are done again each time it wakes up, also `Date.now()` and random numbers. `workflows`
- **A cron job that means local time.** It is UTC, and twice a year everybody is surprised. And if one run fails, does the next one catch up? `cron`

## Doors

- **`workers.dev` and the addresses of test versions.** The same program, without your rules, and without Access. Switch the first off with `"workers_dev": false`, put Access in front of all the others, or both. `doors`
- **Access in front of it, and the program believes any header.** Whoever finds another way in writes the header themselves. Check the signature of `Cf-Access-Jwt-Assertion`, with `aud`. `access`, `doors`
- **`WHERE id = ?` with an id that comes from outside,** and nobody asks whose it is. No firewall can see that. `owner`
- **Text and variables in the same SQL.** Always `?` and `bind()`. `siege`
- **`X-Forwarded-For` for a limit or a ban.** Everybody can write it. `cf-connecting-ip` is the one that Cloudflare has written. `ratelimit`
- **A limit for each address,** where a whole school has one, and an attacker has a thousand. Count what is scarce: the account, the seat, the login. And limits count in each data center by itself. `ratelimit`, `passwords`
- **Turnstile only in the page.** The page is the visitor's. The secret question to `siteverify` has to come from the Worker, and has to say no if it gets no answer. `ddos`
- **An error message with a reason in it,** or “unknown user” and “wrong password” as two sentences. `hints`
- **The own server still answers everybody.** The rules at Cloudflare help only those who come through Cloudflare. A tunnel, or a certificate of your own. `tunnel`, `nobody`
- **“Flexible” encryption.** It is half the way open, and together with a redirect to https it is a loop. “Full (strict)”. `tls`
- **A secret in `vars`,** in the code, or in a build step where the packages of other people also run. `keys`, `package`
- **A token without an end, for everything, from everywhere.** That is what you get if you say nothing. `keys`

## Models

- **Private data, text from strangers, and a way out, all in the same room.** One of the three has to leave. A better instruction to the model does not help. `letter`
- **What a model has written is used as an order,** as SQL, as HTML, as the address of a `fetch()`. Treat it like something from a stranger. `agents`, `letter`
- **A tool that can do more than the task needs,** with the id of the person as an argument that the model fills in. The id comes from the session. `agents`, `siege`
- **No upper limit for what an evening of questions costs.** A budget in the gateway, and a limit for each account. `gateway`, `bill`
- **Search by meaning over documents of several customers,** filtered afterwards. Filter in the question, by namespace or metadata. `rag`

## Running it

- **The new code needs the new column, and both come at once.** For some minutes, two versions run. First add, then use, then, days later, remove. `deploys`
- **“We can always roll back.”** The code, yes. Not the data, not a migration, not an object's class. `deploys`
- **A new name in Terraform for the same thing.** For Terraform, that is one to destroy and one to make. Buckets and databases go with what is in them. `moved { }`, and read the plan for `-/+`. `terraform`
- **Changes in the dashboard of something that Terraform owns.** The next `apply` takes them away. `terraform`
- **Logs without a request id, or with addresses of people in them.** The first cannot be followed, the second must not be kept. `observe`, `quiet`
- **On the free plan, a limit is an error for your visitors, and not a bill for you.** On the paid plan it is the other way round. Decide which one you want. `bill`
