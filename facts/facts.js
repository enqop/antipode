// Every number about Cloudflare in this project, with the page it comes from and
// the words on that page that say it.
//
//   node tools/check-facts.mjs     asks Cloudflare's documentation if it is still true
//
// The simulator uses these values to run and to calculate bills, and the lessons
// show them. When Cloudflare changes one, change it here and everything follows.
//
//   v     the value, as the simulator uses it
//   say   the fact in plain words
//   page  where it is on developers.cloudflare.com
//   file  where it is in github.com/cloudflare/cloudflare-docs, if that is another place
//   q     the words that say it

import { elsewhere } from './elsewhere.js';

export const CHECKED = '2026-12-30';

export const facts = {
  // ------------------------------------------------------------- Workers ---
  'workers.free.requests': { v: 100_000, say: 'The free plan includes 100,000 requests to your Workers a day.', page: 'workers/platform/limits', q: '| 100,000/day | No limit |' },
  'workers.free.cpu': { v: 10, say: 'On the free plan a Worker may use the processor for 10 milliseconds per request.', page: 'workers/platform/limits', q: '| CPU time per HTTP request | 10 ms | 5 min (default: 30 seconds) |' },
  'workers.paid.cpu': { v: 30_000, say: 'On the paid plan the limit is 30 seconds of processor time, and you can raise it to 5 minutes.', page: 'workers/platform/limits', q: '| CPU time per HTTP request | 10 ms | 5 min (default: 30 seconds) |' },
  'workers.average.cpu': { v: 2.2, say: 'The average Worker uses the processor for 2.2 milliseconds per request.', page: 'workers/platform/limits', q: 'The average Worker uses approximately 2.2 ms per request.' },
  'workers.memory': { v: 128, say: 'A Worker has 128 MB of memory, shared by all the requests it is handling at the same time.', page: 'workers/platform/limits', q: 'Each [isolate](/workers/reference/how-workers-works/#isolates) can consume up to 128 MB of memory' },
  'workers.free.subrequests': { v: 50, say: 'On the free plan a Worker can call other services 50 times per request.', page: 'workers/platform/limits', q: '| Subrequests per invocation | 50 | 10,000 (up to 10M) |' },
  'workers.paid.subrequests': { v: 10_000, say: 'On the paid plan a Worker can call other services 10,000 times per request, or more if you raise the limit.', page: 'workers/platform/limits', q: '| Subrequests per invocation | 50 | 10,000 (up to 10M) |' },
  'workers.connections': { v: 6, say: 'A Worker can wait for the beginning of six answers at once. A seventh call waits its turn.', page: 'workers/platform/limits', q: 'Each Worker invocation can have up to six connections simultaneously waiting for response headers.' },
  'workers.waituntil': { v: 30_000, say: 'Work passed to waitUntil() may go on for up to 30 seconds after the answer was sent.', page: 'workers/platform/limits', q: '`waitUntil()` can extend execution for up to 30 seconds after the response is sent or the client disconnects.' },
  'workers.price.base': { v: 5, say: 'The paid plan costs at least $5 a month.', page: 'workers/platform/pricing', q: 'for a minimum charge of $5 USD per month for an account' },
  'workers.price.requests': { v: 0.3, included: 10e6, say: 'The paid plan includes 10 million requests a month. Each further million costs $0.30.', page: 'workers/platform/pricing', q: '10 million included per month <br /> +$0.30 per additional million' },
  'workers.price.cpu': { v: 0.02, included: 30e6, say: 'It includes 30 million milliseconds of processor time. Each further million costs $0.02. Waiting is free.', page: 'workers/platform/pricing', q: '30 million CPU milliseconds included per month<br /> +$0.02 per additional million CPU milliseconds' },
  'workers.assets.free': { v: 0, say: 'Requests for static files are free and unlimited.', page: 'workers/platform/pricing', q: 'Requests to static assets are free and unlimited.' },

  // ------------------------------------------------------------------ KV ---
  'kv.ttl': { v: 60, say: 'A data center keeps what it read from KV for 60 seconds, unless you say otherwise.', page: 'kv/api/read-key-value-pairs', q: '(default: 60, minimum: 30)' },
  'kv.ttl.min': { v: 30, say: 'The shortest time you can ask for is 30 seconds.', page: 'kv/platform/limits', q: '| 30 seconds | 30 seconds |' },
  'kv.delay': { v: 60, say: 'A change can take 60 seconds or more to be seen in other places.', page: 'kv/concepts/how-kv-works', q: 'Changes may take up to 60 seconds or more to be visible in other global network locations as their cached versions of the data time out.' },
  'kv.missing': { v: true, say: 'KV also remembers that a key was not there, so a new key can take just as long to appear.', page: 'kv/concepts/how-kv-works', q: 'Negative lookups indicating that the key does not exist are also cached' },
  'kv.writes': { v: 1, say: 'You can write to the same key once a second.', page: 'kv/platform/limits', q: '| Writes to same key | 1 per second | 1 per second |' },
  'kv.value': { v: 25 * 1024 * 1024, say: 'A value can be up to 25 MiB.', page: 'kv/platform/limits', q: '| Value size | 25 MiB | 25 MiB |' },
  'kv.calls': { v: 1000, say: 'One request can use KV 1,000 times.', page: 'kv/platform/limits', q: '| Operations/Worker invocation [^1] | 1000 | 1000 |' },
  'kv.price.reads': { v: 0.5, included: 10e6, say: 'Reads: 10 million a month included, then $0.50 per million.', page: 'kv/platform/pricing', file: 'partials/workers/kv_pricing.mdx', q: '| Keys read | 100,000 / day | 10 million/month, + $0.50/million |' },
  'kv.price.writes': { v: 5, included: 1e6, say: 'Writes: 1 million a month included, then $5 per million. That is ten times the price of a read.', page: 'kv/platform/pricing', file: 'partials/workers/kv_pricing.mdx', q: '| Keys written | 1,000 / day | 1 million/month, + $5.00/million |' },
  'kv.price.storage': { v: 0.5, included: 1, say: 'Storage: 1 GB included, then $0.50 per GB a month.', page: 'kv/platform/pricing', file: 'partials/workers/kv_pricing.mdx', q: '| Stored data | 1 GB | 1 GB, + $0.50/ GB-month |' },

  // ------------------------------------------------------------------ R2 ---
  'r2.price.storage': { v: 0.0185, included: 10, say: 'Storage costs $0.0185 per GB a month, and the first 10 GB are free. Whoever subscribed before 1 January 2027 pays $0.015 until 15 March 2027.', page: 'r2/pricing', q: '| Storage | $0.0185 / GB-month | $0.01 / GB-month |' },
  'r2.price.a': { v: 4.5, included: 1e6, say: 'Writing and listing (class A): 1 million a month free, then $4.50 per million.', page: 'r2/pricing', q: '| Class A Operations | $4.50 / million requests | $9.00 / million requests |' },
  'r2.price.b': { v: 0.36, included: 10e6, say: 'Reading (class B): 10 million a month free, then $0.36 per million.', page: 'r2/pricing', q: '| Class B Operations | $0.36 / million requests | $0.90 / million requests |' },
  'r2.price.egress': { v: 0, say: 'Sending files out to the Internet is free.', page: 'r2/pricing', q: '| Egress (data transfer to Internet) | Free [^1] | Free [^1] |' },

  // ------------------------------------------------------------------ D1 ---
  'd1.price.read': { v: 0.001, included: 25e9, say: 'Rows read: 25 billion a month included, then $0.001 per million.', page: 'd1/platform/pricing', file: 'partials/workers/d1-pricing.mdx', q: 'First 25 billion / month included + $0.001 / million rows' },
  'd1.free.read': { v: 5e6, say: 'On the free plan, a database may look at 5 million rows a day.', page: 'd1/platform/pricing', file: 'partials/workers/d1-pricing.mdx', q: '| Rows read | 5 million / day |' },
  'd1.price.written': { v: 1, included: 50e6, say: 'Rows written: 50 million a month included, then $1.00 per million.', page: 'd1/platform/pricing', file: 'partials/workers/d1-pricing.mdx', q: 'First 50 million / month included + $1.00 / million rows' },
  'd1.price.storage': { v: 0.75, included: 5, say: 'Storage: 5 GB included, then $0.75 per GB a month.', page: 'd1/platform/pricing', file: 'partials/workers/d1-pricing.mdx', q: 'First 5 GB included + $0.75 / GB-mo' },
  'd1.scan': { v: true, say: 'You pay for the rows a query looks at, not for the rows it returns.', page: 'd1/platform/pricing', file: 'partials/workers/d1-pricing.mdx', q: 'Rows read measure how many rows a query reads (scans), regardless of the size of each row.' },
  'd1.index.write': { v: 1, say: 'Every index on a table adds one row written to every write that touches it.', page: 'd1/platform/pricing', file: 'partials/workers/d1-pricing.mdx', q: 'Indexes will add an additional written row when writes include the indexed column' },
  'd1.size': { v: 10, say: 'One database can grow to 10 GB. On the free plan the limit is 500 MB.', page: 'd1/platform/limits', q: '10 GB (Workers Paid) / 500 MB (Free)' },
  'd1.parameters': { v: 100, say: 'One query can have at most 100 values that are filled in with bind().', page: 'd1/platform/limits', q: '| Maximum bound parameters per query | 100 |' },
  'd1.travel': { v: 30, say: 'You can take a database back to any minute of the last 30 days. On the free plan it is 7 days.', page: 'd1/reference/time-travel', q: 'You can restore a database to any minute within the last 7 days on the Workers Free plan or 30 days on the Workers Paid plan.' },
  'd1.sessions': { v: true, say: 'Read replicas are only used if you ask through a session. Otherwise every query goes to the primary.', page: 'd1/best-practices/read-replication', q: 'otherwise all queries will continue to be executed only by the primary database' },
  'd1.lag': { v: true, say: 'A replica can be behind the primary, and nobody promises by how much.', page: 'd1/best-practices/read-replication', q: 'a read replica may be arbitrarily out of date' },

  // ---------------------------------------------------------- Hyperdrive ---
  'hyperdrive.price': { v: 0, say: 'Hyperdrive is included. The free plan allows 100,000 queries a day, the paid plan has no limit.', page: 'hyperdrive/platform/pricing', file: 'partials/workers/hyperdrive_pricing.mdx', q: '| Database queries[^2] | 100,000 / day         | Unlimited |' },
  'hyperdrive.cache': { v: 60, say: 'Hyperdrive keeps the answers to reading queries for 60 seconds, unless you say otherwise.', page: 'hyperdrive/concepts/query-caching', q: '`max_age` = 60 seconds (1 minute)' },
  'hyperdrive.fresh': { v: true, say: 'It does not throw these answers away when you write to the database.', page: 'hyperdrive/concepts/query-caching', q: 'Hyperdrive does not purge or invalidate cached read query results when your application writes to your database.' },
  'hyperdrive.connections': { v: 20, say: 'It opens about 20 connections to your database on the free plan, and up to 1,500 on the paid plan.', page: 'hyperdrive/platform/limits', q: '| ~20 connections | up to 1,500 connections |' },

  // ----------------------------------------------------- Durable Objects ---
  'do.place': { v: true, say: 'An object is made near the first person who asks for it, and it does not move later.', page: 'durable-objects/reference/data-location', q: 'Durable Objects do not currently change locations after they are created' },
  'do.accept': { v: true, say: 'With accept(), an object stays awake and is billed as long as the connection is open.', page: 'durable-objects/platform/pricing', file: 'partials/durable-objects/durable-objects-pricing.mdx', q: 'Calling `accept()` on a WebSocket in an Object will incur duration charges for the entire time the WebSocket is connected.' },
  'do.messages': { v: 20, say: 'Twenty messages that come in over a WebSocket count as one request. Messages that go out are free.', page: 'durable-objects/platform/pricing', file: 'partials/durable-objects/durable-objects-pricing.mdx', q: 'a 20:1 ratio is applied to incoming WebSocket messages' },
  'do.rate': { v: 1000, say: 'One object can handle about 1,000 requests a second. That is a soft limit, not a promise.', page: 'durable-objects/best-practices/rules-of-durable-objects', q: '[soft limit of 1,000 requests per second per object](/durable-objects/platform/limits/). This is not guaranteed throughput' },
  'do.storage': { v: 10, say: 'One object can keep up to 10 GB.', page: 'durable-objects/platform/limits', q: '| Storage per Durable Object | 10 GB [^3] |' },
  'do.sleep': { v: 10_000, say: 'After 10 quiet seconds an object can go to sleep, even with visitors still connected. Sleeping is free.', page: 'durable-objects/concepts/durable-object-lifecycle', q: 'After 10 seconds of no incoming request or event, and all the above conditions satisfied, the Durable Object will transition into the **hibernated** state.' },
  'do.price.requests': { v: 0.15, included: 1e6, say: 'Requests: 1 million a month included, then $0.15 per million.', page: 'durable-objects/platform/pricing', file: 'partials/durable-objects/durable-objects-pricing.mdx', q: '1 million / month, + $0.15/million' },
  'do.price.duration': { v: 12.5, included: 400_000, say: 'Time awake: 400,000 GB-seconds a month included, then $12.50 per million.', page: 'durable-objects/platform/pricing', file: 'partials/durable-objects/durable-objects-pricing.mdx', q: '400,000 GB-s / month, + $12.50/million GB-s' },

  // ------------------------------------------------ Queues and Workflows ---
  'queues.once': { v: true, say: 'A message is delivered at least once. Now and then that means twice.', page: 'queues/reference/delivery-guarantees', q: 'messages are guaranteed to be delivered at least once, and in rare occasions, may be delivered more than once' },
  'queues.price': { v: 0.4, included: 1e6, say: 'The first million operations a month are included, then $0.40 per million. Most messages take three: write, read, delete.', page: 'queues/platform/pricing', file: 'partials/workers/queues_pricing.mdx', q: '1,000,000 operations/month included + $0.40/million operations' },

  'queues.retry': { v: 3, say: 'A message that fails is tried three more times, unless you say otherwise. Then it goes to the dead letter queue, or it is deleted.', page: 'queues/configuration/batching-retries', q: 'You can set `max_retries` (defaults to 3)' },
  'queues.batch': { v: true, say: 'If one message of a batch fails, the whole batch comes back, except for those you have acknowledged.', page: 'queues/configuration/batching-retries', q: 'the entire batch is retried, unless you have [explicitly acknowledged]' },
  'queues.time': { v: 15, say: 'A consumer may work on one batch for 15 minutes.', page: 'queues/platform/limits', q: '15 minutes <sup>5</sup>' },
  'workflows.price.steps': { v: 0.8, included: 500_000, say: 'Workflows: 500,000 steps a month included, then $0.80 per 100,000. A repeated try is not a new step.', page: 'workflows/reference/pricing', file: 'partials/workflows/workflows-pricing.mdx', q: '500,000 included per month + $0.80/ additional 100,000 per month' },
  'workflows.idle': { v: true, say: 'A Workflow that sleeps or waits uses no processor time.', page: 'workflows/reference/pricing', q: 'paused as a result of calling `step.sleep`, or otherwise idle, does not incur CPU time' },
  'workflows.sleep': { v: 5, say: 'A Workflow can sleep or wait for up to five years.', page: 'workflows/reference/limits', q: 'timeout duration             | 5 years' },
  'workflows.retries': { v: 5, say: 'A step that fails is tried again up to five times: after 10 seconds, then 20, 40, 80 and 160.', page: 'workflows/build/sleeping-and-retrying', q: 'limit: 5, delay: 10000, backoff: "exponential"' },
  'cron.utc': { v: true, say: 'Cron Triggers run on UTC, the clock of Greenwich without summer time.', page: 'workers/configuration/cron-triggers', q: 'Cron Triggers execute on UTC time.' },
  'cron.delay': { v: 15, say: 'After you change a cron expression, it can take up to 15 minutes until it counts everywhere.', page: 'workers/configuration/cron-triggers', q: 'may take several minutes (up to 15 minutes) to propagate' },
  'cron.free': { v: 5, say: 'The free plan allows 5 Cron Triggers for your account.', page: 'workers/platform/limits', q: 'per account | 5 | 1,000 |' },

  // ------------------------------------------------------------ Running it ---
  'versions.random': { v: true, say: 'During a gradual deployment, each request finds its version by chance. Two requests of the same visitor can meet two versions.', page: 'workers/versions-and-deployments/gradual-deployments', q: 'each request is independently routed to a version based on the configured percentages' },
  'versions.rollback': { v: 100, say: 'You can go back to any of the last 100 versions.', page: 'workers/versions-and-deployments/rollbacks', q: 'You can only roll back to the 100 most recently published versions.' },

  'spend.limit': { v: true, say: 'You can set a spending limit for Workers and for Durable Objects. When it is reached, Cloudflare stops them. Other products go on.', page: 'billing/manage/spend-management', q: 'When a product reaches its spending limit, Cloudflare blocks supported operations until the next billing period or until you change the limit.' },
  'spend.alert': { v: true, say: 'A budget alert sends you an email when everything together costs more than you have said. Nothing is stopped.', page: 'billing/manage/budget-alerts', file: 'docs/billing/manage/optimize-costs.mdx', q: 'sends an email notification when your total spend crosses a dollar threshold you define' },
  'lb.retry': { v: true, say: 'When the connection to one server fails, a load balancer tries once more with another healthy server.', page: 'load-balancing/understand-basics/adaptive-routing', file: 'partials/fundamentals/zero-downtime-failover-retry-on-error.mdx', q: 'will trigger a single retry only if there is another healthy endpoint in the pool' },
  'lb.interval': { v: 15, say: 'Without an enterprise contract, a monitor can ask your servers every 15 seconds, and not more often.', page: 'load-balancing/reference/limitations', q: 'Monitor intervals | 15s (min), 3600s (max)' },
  'logs.price': { v: 0.25, included: 50, say: 'The paid plan includes 50 GB of logs and traces a month. Each further GB costs $0.25.', page: 'observability/pricing', q: '| Extra ingestion | Not available | $0.25 per GB |' },
  'logs.days': { v: 7, say: 'Logs are kept for seven days.', page: 'workers/observability/logs/workers-logs', q: '| Maximum log retention period | 7 days |' },
  'traces.beta': { v: true, say: 'Traces need no change in your code: calls to databases, stores and other servers are recorded by themselves. They are in beta.', page: 'workers/observability/traces', q: 'no code changes or SDK are required' },
  'dns.negative': { v: 1800, say: '“There is no such name” is remembered too. With the usual settings, for up to 30 minutes.', page: 'dns/manage-dns-records/reference/dns-record-types', q: '| `1800`  | `60`    | `86400` |' },
  'terraform.drift': { v: true, say: 'When somebody changes something in the dashboard that Terraform looks after, the next apply may undo it without anyone noticing.', page: 'terraform/versioning-with-git/spot-changes-made-in-the-dashboard', q: 'The next apply in that folder may undo their change without anyone noticing.' },
  'terraform.settings': { v: true, say: 'A zone setting cannot be destroyed. When you take it out of the file, Cloudflare keeps the last value.', page: 'terraform/versioning-with-git/make-review-and-undo-a-change', q: 'If the change added a resource that cannot be destroyed, such as a zone setting, undoing it only removes the resource from Terraform.' },

  // ------------------------------------------------------------ Security ---
  'waf.rules': { v: 5, say: 'Custom rules: 5 on the free plan, 20 on Pro, 100 on Business, 1,000 on Enterprise.', page: 'waf/custom-rules', q: '| Number of rules | 5 | 20 | 100 | 1,000 |' },
  'waf.managed': { v: true, say: 'The large set of rules that Cloudflare maintains comes with Pro and higher plans. The free plan has a smaller set.', page: 'waf/managed-rules', q: '| Cloudflare Managed Ruleset | No | Yes | Yes | Yes |' },
  'waf.emergency': { v: 5, say: 'In December 2026, Cloudflare published managed rules in an emergency five times, and 27 times in the whole year.', page: 'waf/change-log', file: 'changelog/waf/2026-12-18-emergency-waf-release.mdx', q: 'Emergency' },
  'waf.before': { v: true, say: 'The rule against the hole in React was there on 2 December 2025, one day before the hole became known.', page: 'waf/change-log', file: 'changelog/waf/2025-12-03-emergency-waf-release.mdx', q: 'The WAF rule deployed yesterday to block unsafe deserialization-based RCE has been updated.' },
  'ratelimit.colo': { v: true, say: 'Rate limits are counted in each data center by itself, not for the whole world.', page: 'waf/rate-limiting-rules/request-rate', q: 'Counters are not shared across data centers' },
  'ratelimit.free': { v: 10, say: 'The free plan has one rate limiting rule. It counts requests of each IP address in 10 seconds.', page: 'waf/rate-limiting-rules', file: 'partials/waf/rate-limiting-availability-by-plan.mdx', q: '| 10 s | All supported values up to 1&nbsp;min' },
  'ratelimit.periods': { v: [10, 15, 20, 30, 40, 45, 60, 90, 120, 180, 240, 300, 480, 600, 900, 1200, 1800, 2400, 3600, 65535, 86400], say: 'A rate limit can only count for certain times: 10, 15, 20, 30, 40, 45 or 60 seconds, and some longer ones up to a day.', page: 'waf/rate-limiting-rules', file: 'partials/waf/rate-limiting-availability-by-plan.mdx', q: '10, 15, 20, 30, 40, 45, 60 (1 min), 90, 120 (2 min), 180 (3 min), 240 (4 min), 300 (5 min), 480, 600 (10 min), 900, 1200 (20 min), 1800, 2400, 3600 (1 h), 65535, 86400 (1 day).' },
  'ratelimit.longest': { v: [10, 60, 600, 65535], say: 'How long a rate limit may count depends on the plan: 10 seconds on Free, a minute on Pro, ten minutes on Business, and most of a day on Enterprise.', page: 'waf/rate-limiting-rules', file: 'partials/waf/rate-limiting-availability-by-plan.mdx', q: '| Counting periods | 10 s | All supported values up to 1&nbsp;min[^3] | All supported values up to 10&nbsp;min[^3] | All supported values up to 65,535&nbsp;s[^3]' },
  'ddos.free': { v: true, say: 'Protection against DDoS attacks is included in every plan, without a limit on the size of the attack.', page: 'ddos-protection', q: '| Standard, unmetered DDoS protection (layers 3-7) | Yes | Yes | Yes | Yes | Yes |' },
  'ddos.fast': { v: true, say: 'When Cloudflare detects an attack, it writes rules against it within seconds.', page: 'ddos-protection/frequently-asked-questions', q: 'When it detects an attack, it deploys rules within seconds to mitigate the malicious traffic.' },
  'tunnel.connections': { v: 4, say: 'A tunnel keeps four connections open, to two different data centers.', page: 'tunnel', q: 'Each tunnel maintains four long-lived connections to two Cloudflare data centers' },
  'access.deny': { v: true, say: 'Access lets nobody in unless a policy says so.', page: 'cloudflare-one/access-controls/policies', q: 'Since Access is deny by default' },
  'access.or': { v: true, say: 'One fitting line under “include” is enough. Under “require”, every line has to fit.', page: 'cloudflare-one/access-controls/policies', q: 'users need to meet only one of the criteria' },

  // ------------------------------------------------------------------ AI ---
  'ai.price': { v: 0.011, free: 10_000, say: 'Workers AI costs $0.011 per 1,000 neurons. The first 10,000 a day are free.', page: 'workers-ai/platform/pricing', q: 'is priced at **$0.011 per 1,000 Neurons**' },
  'gateway.exact': { v: true, say: 'AI Gateway answers from its cache only if the whole request is exactly the same.', page: 'ai-gateway/features/caching', q: 'caching is based on **exact match** of the entire request' },
  'gateway.policy': { v: true, say: 'A policy says who may use which models, and how much they may spend. When a budget is used up, the gateway answers 429.', page: 'ai-gateway/features/policies', q: 'If any applicable limit is used up, AI Gateway rejects the request with a `429`' },
  'gateway.closed': { v: true, say: 'After the first policy, the gateway turns away everything that fits no policy.', page: 'ai-gateway/features/policies', q: 'When a gateway has at least one policy, requests that do not match any policy are blocked with a `403`' },
  'vectorize.price.queried': { v: 0.01, included: 50e6, say: 'Vectorize: 50 million queried dimensions a month included, then $0.01 per million.', page: 'vectorize/platform/pricing', file: 'partials/vectorize/vectorize-pricing.mdx', q: 'First 50 million queried vector dimensions / month included + $0.01 per million' },
  'vectorize.async': { v: true, say: 'A new vector can be found after a few seconds.', page: 'vectorize/reference/client-api', q: 'It typically takes a few seconds for inserted vectors to be available for' },
  'vectorize.price.stored': { v: 0.0005, included: 10e6, say: 'Vectorize: 10 million stored dimensions included, then $0.05 per 100 million.', page: 'vectorize/platform/pricing', file: 'partials/vectorize/vectorize-pricing.mdx', q: 'First 10 million stored vector dimensions + $0.05 per 100 million' },

  // ------------------------------------------------------------ the stranger ---
  'workers.timingsafe': { v: true, say: 'Workers can compare two secrets in a way that always takes the same time: crypto.subtle.timingSafeEqual().', page: 'workers/best-practices', q: 'use `crypto.subtle.timingSafeEqual()` to prevent timing side-channel attacks' },
  'ray.id': { v: true, say: 'Every request that passes Cloudflare has a number of its own, the Ray ID. Your code finds it in the header cf-ray.', page: 'fundamentals/reference/cloudflare-ray-id', q: 'Ray IDs are added as a [request header, cf-ray]' },

  'ct.custom': { v: true, say: 'Every custom domain of a Worker gets a certificate for exactly this name. The name can then be read in public lists.', page: 'workers/configuration/routing/custom-domains', q: 'Because this certificate is issued for the exact attached hostname, that hostname can appear in public Certificate Transparency (CT) logs even if your zone already has a wildcard certificate' },
  'ct.alerts': { v: true, say: 'Cloudflare can send you a mail when a new certificate is made for your domain. You have to switch it on.', page: 'ssl/edge-certificates/additional-options/certificate-transparency-monitoring', q: 'Alerts are turned off by default.' },

  'dev.previews': { v: true, say: 'Switching off the address under workers.dev does not switch off the addresses of test versions.', page: 'workers/configuration/routing/workers-dev', q: 'Disabling your `workers.dev` route does not disable [Version URLs]' },
  'dev.public': { v: true, say: 'The address of a preview is open to everybody, unless you put Access in front of it.', page: 'workers/previews', q: 'Preview URLs are public by default.' },
  'dev.access': { v: true, say: 'One application in Access can stand in front of all previews of all your Workers.', page: 'workers/configuration/cloudflare-access', q: 'To protect only preview deployments for every Worker, create a self-hosted Access application with an `all_preview_workers` destination' },
  'dev.version': { v: true, say: 'An uploaded version with an address of its own works with your real data. For pull requests, use previews. They have their own data.', page: 'workers/versions-and-deployments/version-urls', q: 'A Version URL runs one uploaded version against your production resources' },
  'dev.block': { v: true, say: 'A preview does not take over the settings of the live version. What it may use stands in a block of its own, "previews".', page: 'workers/previews/configuration', q: 'Previews do not inherit production settings.' },

  'origin.shared': { v: true, say: 'All customers of Cloudflare share the same addresses. A server that lets only these in does not know whose rules a visitor has passed.', page: 'reference-architecture/architectures/identity-gated-edge', q: 'Allowlisting them does not identify your deployment.' },

  'leaked.free': { v: true, say: 'The check for stolen passwords is part of every plan. On the free plan it is on from the beginning.', page: 'waf/detections', q: 'On Free plans, the leaked credentials detection is enabled by default, and no action is required.' },
  'leaked.paid': { v: true, say: 'On a paid plan you have to switch the check on yourself.', page: 'waf/detections/leaked-credentials/get-started', file: 'partials/waf/leaked-credentials-detection-enable.mdx', q: 'On paid plans, you can turn on the detection in the Cloudflare dashboard, via API, or using Terraform.' },
  'leaked.hash': { v: true, say: 'Cloudflare does not keep the passwords that it checks. It compares fingerprints.', page: 'waf/detections/leaked-credentials', q: 'Cloudflare does not store, log, or retain plaintext end-user passwords when performing leaked credential checks.' },

  'dmarc.free': { v: true, say: 'Cloudflare turns the reports about false letters into tables that people can read. This is part of every plan, if your DNS is at Cloudflare.', page: 'dmarc-management', q: 'DMARC Management is available to all Cloudflare customers with [Cloudflare DNS](/dns/).' },
  'spf.one': { v: true, say: 'A domain may have only one SPF record. With two of them, none counts.', page: 'dns/manage-dns-records/how-to/set-up-google-workspace', q: 'Multiple TXT records beginning with `v=spf1` cause SPF failures.' },
  'mfa.key': { v: true, say: 'A security key, a fingerprint or a face can also protect your own account at Cloudflare, and none of them can be typed into a false page.', page: 'fundamentals/user-profiles/2fa', q: 'A security key provides phishing-resistant multifactor authentication to your Cloudflare account' },
  'mfa.access': { v: true, say: 'Access can ask for a second proof itself, and for a stricter one in front of the things that matter.', page: 'cloudflare-one/access-controls/access-settings/independent-mfa', q: 'you can enforce stricter authentication methods like hardware security keys on sensitive applications without requiring them across your entire organization' },

  'token.forever': { v: true, say: 'If you say nothing, a token at Cloudflare never expires.', page: 'fundamentals/api/how-to/restrict-tokens', q: 'By default, tokens do not expire and are long lived.' },
  'token.anywhere': { v: true, say: 'If you say nothing, a token works from every address in the world.', page: 'fundamentals/api/how-to/restrict-tokens', q: 'By default, if no filtering is applied, all IP addresses can use the token.' },
  'token.verify': { v: true, say: 'Whether a token is alive can be asked from everywhere, even if the token works only in one place.', page: 'fundamentals/api/how-to/restrict-tokens', q: 'Client IP address range filtering is not applied to the [Verify Token]' },
  'token.scan': { v: true, say: 'If GitHub finds a Cloudflare token in public code, Cloudflare switches it off at once and writes you a mail.', page: 'fundamentals/api/get-started/token-formats', file: 'changelog/fundamentals/2026-04-10-secret-scanning-support.mdx', q: '**Cloudflare immediately deactivates the token** to prevent unauthorized access.' },
  'token.one': { v: true, say: 'A token can be limited to single Workers. To make a new Worker, it needs the role “Admin” for all of them.', page: 'workers/authorization/workers', q: 'Per-Worker roles apply only to the Workers you select.' },
  'token.bindings': { v: true, say: 'Whoever may deploy a Worker needs no permission for the databases and buckets that are connected to it.', page: 'workers/authorization/workers', q: 'For those resources, you do not need separate permissions on the bound resources to deploy the Worker.' },
  'fed.outside': { v: true, say: 'With federated credentials there is no key to store, and the pass never gets into the memory of your Worker.', page: 'workers/configuration/federated-credentials', q: 'no static keys stored, and no credentials in Worker memory' },
  'secret.timing': { v: true, say: 'Two secrets are compared with timingSafeEqual(), so that the clock does not tell how much was right.', page: 'workers/best-practices', q: 'use `crypto.subtle.timingSafeEqual()` to prevent timing side-channel attacks' },

  'guard.p1': { v: true, say: 'The guard in the AI Gateway can look for letters that give orders, and stop them before a model reads them.', page: 'ai-gateway/features/guardrails', q: 'It uses `@cf/meta/prompt-guard-2-86m` to check prompts for [prompt injection]' },
  'loader.null': { v: true, say: 'A program that a model has written can run in a Dynamic Worker, with no way out at all.', page: 'dynamic-workers/usage/egress-control', q: 'Set `globalOutbound` to `null` to fully isolate the dynamic Worker from the network' },

  'env.import': { v: true, say: 'Every file of a Worker, also one from a package, can import `env` and with it everything that this Worker is connected to.', page: 'workers/runtime-apis/bindings', q: 'as an argument through many function calls if you need to access a binding from a deeply-nested' },
  'csm.free': { v: true, say: 'On every plan, Cloudflare can show you a list of the scripts that the browsers of your visitors have loaded.', page: 'client-side-security', q: '| Script monitoring | Yes | Yes | Yes | Yes | Yes |' },
  'csm.change': { v: true, say: 'Cloudflare can also tell you when the code of a script has changed, but only as an extra for large customers.', page: 'client-side-security', q: '| Code change detection and alerting | No | No | No | No | Yes |' },
  'js.polyfill': { v: true, say: 'In June 2024, the script library polyfill.io was found to send visitors elsewhere. Cloudflare replaces it with a safe copy, on free plans without being asked.', page: 'waf/tools/replace-insecure-js-libraries', q: 'The feature is available in all Cloudflare plans, and is turned on by default on Free plans.' },
  'alert.score': { v: 200, say: 'Cloudflare can write to you when there are suddenly many events in the firewall: far more than in the last six hours, and at least 200.', page: 'waf/reference/alerts', q: 'An alert is triggered whenever the z-score value is above 3.5 and the spike crosses a threshold of 200 security events.' },
  'token.once': { v: true, say: 'A token is shown one single time, when it is made. After that, nobody can read it, not even its owner.', page: 'fundamentals/api/get-started/create-token', q: 'The token is only shown once.' },
  'token.more': { v: true, say: 'A token can be allowed to make more tokens.', page: 'fundamentals/api/how-to/create-via-api', q: 'To create account-owned API tokens, create a token with **Account** > **Account API Tokens** > **Edit**.' },
  'audit.view': { v: true, say: 'The audit log also knows who has only looked. The dashboard hides these lines at first.', page: 'fundamentals/account/account-security/audit-logs', q: 'By default, the Audit Logs v2 dashboard excludes `view` actions to reduce noise.' },
  'versions.new': { v: true, say: 'A new secret makes a new version, exactly like new code.', page: 'workers/versions-and-deployments/index', q: 'Cloudflare creates a new version every time you upload code or change a Worker\'s settings or secrets.' },
  'audit.keep': { v: 18, say: 'The audit log of your account is always on, and it remembers 18 months.', page: 'fundamentals/account/account-security/audit-logs', q: 'Audit logs are retained for 18 months before being deleted. No additional setup is required.' },
  'events.keep': { v: 31, say: 'The page with the security events shows the last 31 days.', page: 'waf/analytics/security-events', q: '| Historical time (data retention) | Up to the last 31 days | Up to the last 31 days | Up to the last 31 days | Up to the last 31 days |' },
  'logs.keep': { v: 7, say: 'Cloudflare keeps the logs of your Workers for at most 7 days.', page: 'workers/observability/logs/workers-logs', q: 'Maximum log retention period' },
  'access.keep': { v: 24, say: 'On the free plan, the list of logins at Access remembers 24 hours.', page: 'cloudflare-one/insights/logs', q: '| **Access logs**                       | 24 hours  | 30 days   | 30 days   | 24 hours  | 180 days     |' },
  // --------------------------------------------------------------- cache ---
  'cache.ttl.200': { v: 7200, say: 'If the server says nothing, a file that can be cached is kept for 2 hours.', page: 'cache/concepts/default-cache-behavior', file: 'partials/cache/edge-ttl.mdx', q: '| 200, 206, 301 | 120m |' },
  'cache.ttl.302': { v: 1200, say: 'Temporary redirects are kept for 20 minutes.', page: 'cache/concepts/default-cache-behavior', file: 'partials/cache/edge-ttl.mdx', q: '| 302, 303 | 20m |' },
  'cache.ttl.404': { v: 180, say: '"Not found" is remembered too, for 3 minutes.', page: 'cache/concepts/default-cache-behavior', file: 'partials/cache/edge-ttl.mdx', q: '| 404, 410 | 3m |' },

  // -------------------------------------------------------------- errors ---
  'error.522': { v: 19_000, say: 'Cloudflare gives up connecting to your server after 19 seconds: error 522.', page: 'support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-522', q: 'Cloudflare does not receive a SYN+ACK within 19 seconds after sending a SYN' },
  'error.524': { v: 125_000, say: 'Cloudflare waits 125 seconds for your server to answer: error 524.', page: 'support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-524', q: 'the origin did not provide an HTTP response before the default 125 seconds' },
};

/** The chapters of both lists: a title, and the fact that comes first. */
export const chapters = [
  ['Workers', 'workers.free.requests'], ['KV', 'kv.ttl'], ['R2', 'r2.price.storage'], ['D1', 'd1.price.read'], ['Hyperdrive', 'hyperdrive.price'], ['Durable Objects', 'do.place'], ['Queues and Workflows', 'queues.once'],
  ['Keeping it running', 'versions.random'], ['Rules, limits and logins', 'waf.rules'], ['Models', 'ai.price'], ['Against the stranger', 'workers.timingsafe'], ['The cache', 'cache.ttl.200'], ['Errors', 'error.522'],
];
export const elsewhereChapters = [['Who comes, and why', 'seen.ct'], ['Passwords, voices and letters', 'seen.reuse'], ['Keys', 'seen.key8'], ['Models and packages', 'seen.trifecta'], ['Holes', 'seen.react'], ['Afterwards', 'law.72h']];

/** The same as [title, [[id, fact], …]]. */
export function byChapter(list = facts, titles = chapters) {
  const ids = Object.keys(list);
  return titles.map(([title, first], i) => [title, ids.slice(ids.indexOf(first), titles[i + 1] ? ids.indexOf(titles[i + 1][1]) : undefined).map((id) => [id, list[id]])]);
}

/** A fact by its name. Asking for one that does not exist is a mistake in our code. */
export function fact(id) {
  const f = facts[id] ?? elsewhere[id];
  if (!f) throw new Error(`There is no fact called "${id}" in facts/facts.js or facts/elsewhere.js.`);
  return f;
}

export const link = (f) => f.url ?? `https://developers.cloudflare.com/${f.page}/`;
/** What to call the source: a word for the eye, and a sentence for the ear. */
export const source = (f) => (f.url ? { word: 'source', say: `source: ${f.who}, ${f.when.slice(0, 4)}` } : { word: 'docs', say: 'docs: the page of Cloudflare that says so' });
