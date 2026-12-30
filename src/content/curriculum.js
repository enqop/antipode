// The way through. Each lesson has a folder in lessons/ with the same name.
// `needs` says which lessons make this one easier. Nothing is ever locked.

export const parts = [
  { id: 'far', title: 'The site is far away', say: 'How the internet works when there is one server and a whole planet of visitors. Nothing here needs any knowledge.' },
  { id: 'near', title: 'Copies nearby', say: 'The same answer does not have to be made twice. Caches, what they keep, and how to make them forget.' },
  { id: 'code', title: 'Code everywhere', say: 'Your own programs in hundreds of cities, without a server.' },
  { id: 'state', title: 'Remembering things', say: 'Data has to live somewhere. Seven places, and how to choose.' },
  { id: 'later', title: 'Work that takes time', say: 'Answer now, do the work later, and survive when something breaks halfway.' },
  { id: 'guard', title: 'Who gets in', say: 'Rules, robots, attacks, and doors that ask who you are.' },
  { id: 'mind', title: 'Machines that read', say: 'Language models, search by meaning, and programs that decide for themselves.' },
  { id: 'stranger', title: 'The stranger', say: 'Attacks are programs that read, learn and try again. See your site with their eyes, close what they find, and know what to do when one gets in.' },
  { id: 'run', title: 'Running it for real', say: 'New versions, settings in files, finding out what went wrong, and what it costs.' },
];

const L = (id, part, title, line, minutes, products = [], needs = []) => ({ id, part, title, line, minutes, products, needs });

export const lessons = [
  L('request', 'far', 'One server on a mountain', 'What happens between a click and a page, and why distance matters more than speed.', 6),
  L('dns', 'far', 'The phone book', 'How a name becomes an address, and what goes wrong when you move.', 7, ['DNS'], ['request']),
  L('proxy', 'far', 'Someone nearby', 'What changes when visitors talk to a computer in their own city.', 6, ['Network'], ['dns']),
  L('tls', 'far', 'A private conversation', 'What the lock in the browser promises, and the loop that breaks so many sites.', 7, ['SSL/TLS'], ['proxy']),

  L('cache', 'near', 'The photo everyone wants', 'A full line to the mountain, and one setting that empties it.', 7, ['CDN'], ['proxy']),
  L('stale', 'near', 'How long is it true?', 'Fresh or fast: choosing how old an answer may be.', 8, ['CDN', 'Cache Rules'], ['cache']),
  L('tiers', 'near', 'A cache for the caches', 'Three hundred cities ask the same question. Your server should hear it once.', 6, ['Tiered Cache', 'Cache Reserve'], ['cache']),

  L('worker', 'code', 'Good evening, Tokyo', 'Your first program that runs in every city.', 8, ['Workers'], ['proxy']),
  L('isolates', 'code', 'The counter that forgets', 'Why a Worker cannot remember, and what that is good for.', 7, ['Workers'], ['worker']),
  L('cpu', 'code', 'Waiting is free', 'Ten milliseconds of thinking, and as much waiting as you like.', 8, ['Workers'], ['worker']),
  L('placement', 'code', 'Close to whom?', 'Near the visitor or near the data: it depends on who talks more.', 7, ['Smart Placement'], ['cpu']),
  L('assets', 'code', 'The parts that never change', 'Pages, pictures and styles that cost nothing to serve.', 6, ['Static Assets', 'Pages'], ['worker']),

  L('kv', 'state', 'Fast to read, slow to change', 'Settings that every city can read at once.', 8, ['KV'], ['isolates']),
  L('r2', 'state', 'Forty terabytes of sky', 'A place for files, and the bill you do not get.', 7, ['R2'], ['cache']),
  L('d1', 'state', 'A question for a database', 'Two hundred thousand stars, and how not to look at all of them.', 9, ['D1'], ['worker']),
  L('replicas', 'state', 'Copies that lag behind', 'Reading nearby without missing your own changes.', 7, ['D1'], ['d1']),
  L('objects', 'state', 'One telescope, two bookings', 'When everybody has to agree on one thing.', 10, ['Durable Objects'], ['kv']),
  L('live', 'state', 'Watching together', 'Connections that stay open, and sleep when nobody speaks.', 8, ['Durable Objects', 'WebSockets'], ['objects']),
  L('hyperdrive', 'state', 'The database you already have', 'Bring your own Postgres, without saying hello every time.', 6, ['Hyperdrive'], ['d1']),
  L('which-store', 'state', 'Where does it belong?', 'Eight things to store, and the reasons for each choice.', 8, ['KV', 'R2', 'D1', 'Durable Objects'], ['objects', 'd1', 'r2']),

  L('queues', 'later', 'Answer now, work later', 'A line for the work, and what happens when a message comes twice.', 9, ['Queues'], ['worker']),
  L('workflows', 'later', 'A long night', 'A program that survives a power cut at three in the morning.', 9, ['Workflows'], ['queues']),
  L('cron', 'later', 'Every night at sunset', 'Work that starts by itself.', 6, ['Cron Triggers'], ['worker']),

  L('rules', 'guard', 'Knocking on every door', 'Strangers try your locks all night. Write the rule that stops them and nobody else.', 8, ['WAF', 'Custom Rules'], ['proxy']),
  L('ratelimit', 'guard', 'Too much of a good thing', 'A school, a broken script, and a fair limit.', 7, ['Rate Limiting'], ['rules']),
  L('ddos', 'guard', 'A hundred thousand strangers', 'When too many come at once, on purpose.', 7, ['DDoS Protection', 'Bot Management', 'Turnstile'], ['rules', 'cache']),
  L('tunnel', 'guard', 'A server without a door', 'How to be reachable without being open.', 7, ['Tunnel'], ['proxy']),
  L('access', 'guard', 'Who are you?', 'A login in front of the control room, without touching the control room.', 8, ['Access', 'Zero Trust'], ['tunnel']),

  L('ai', 'mind', 'Ask the sky', 'A language model behind one line of code, and what a question costs.', 8, ['Workers AI'], ['worker']),
  L('rag', 'mind', 'Knowing before speaking', 'Search by meaning, so that the model answers from your own notes.', 9, ['Vectorize', 'AI Search'], ['ai']),
  L('gateway', 'mind', 'A bill that surprises nobody', 'Every question to every model through one counter.', 7, ['AI Gateway'], ['ai']),
  L('agents', 'mind', 'Let it decide', 'A program that chooses its next step, and the walls around it.', 9, ['Agents', 'Durable Objects'], ['rag', 'objects']),

  L('nobody', 'stranger', 'Nobody is interested in us', 'Why every small site is visited now, and what they look for first.', 7, ['WAF'], ['rules']),
  L('hints', 'stranger', 'Every answer is a hint', 'An error message is a manual, for a program that can read.', 9, ['Workers', 'Workers Observability'], ['nobody', 'worker']),
  L('doors', 'stranger', 'The door nobody remembers', 'Test addresses, previews and old names: the same house, without the lock.', 9, ['Workers', 'Access', 'Tunnel'], ['access', 'nobody']),
  L('owner', 'stranger', 'Your number plus one', 'The most common hole of all, and no firewall can see it.', 8, ['Workers', 'D1', 'API Shield'], ['d1', 'hints']),
  L('passwords', 'stranger', 'The right password, the wrong person', 'What to do when somebody comes in through the front door with a stolen key.', 9, ['Leaked Credentials Checks', 'Turnstile'], ['ratelimit', 'hints']),
  L('voice', 'stranger', 'It sounds like Inés', 'Letters, voices and login pages that look right. And what cannot be copied.', 9, ['Email Routing', 'DMARC Management', 'Access'], ['access', 'dns']),
  L('keys', 'stranger', 'The key under the mat', 'Keys for machines: small, short-lived, or none at all.', 9, ['API Tokens', 'Secrets Store'], ['terraform']),
  L('letter', 'stranger', 'The letter that gives orders', 'A model that reads strangers’ mail, knows secrets and can write. Two of these are enough.', 9, ['AI Gateway', 'Agents'], ['agents']),
  L('package', 'stranger', 'A passenger in the parcel', 'Code from other people, and what it may touch.', 8, ['Workers Builds', 'Page Shield'], ['keys']),
  L('patch', 'stranger', 'Before the patch', 'Four hours between the news and the knock on your door.', 8, ['WAF', 'Managed Rules'], ['rules']),
  L('quiet', 'stranger', 'The quiet one', 'Finding one careful visitor in the log of a busy night.', 8, ['Workers Observability', 'Cron Triggers'], ['observe', 'owner']),
  L('inside', 'stranger', 'Somebody is inside', 'The first hour, in the right order.', 10, ['Audit Logs', 'API Tokens'], ['keys', 'quiet']),
  L('siege', 'stranger', 'The night of the stranger', 'Everything it knows, against everything you have built.', 15, [], ['doors', 'owner', 'keys', 'letter']),

  L('deploys', 'run', 'Friday evening', 'Give the new version to one visitor in ten first.', 7, ['Workers Versions'], ['worker']),
  L('terraform', 'run', 'Settings in a file', 'Changes that can be read, reviewed and undone.', 8, ['Terraform'], ['rules', 'dns']),
  L('observe', 'run', 'Something is slow', 'From a complaint to the line of code.', 8, ['Workers Observability', 'Analytics Engine'], ['d1', 'cpu']),
  L('failover', 'run', 'The power goes out', 'What still works when the mountain does not.', 7, ['Load Balancing', 'Health Checks'], ['stale', 'tiers']),
  L('bill', 'run', 'What it costs', 'Three designs for the same site, and three bills.', 8, ['Pricing'], ['which-store']),
  L('capstone', 'run', 'The night of the comet', 'Everything at once. You decide.', 15, [], ['objects', 'cache', 'queues', 'ratelimit']),
];

export const lesson = (id) => lessons.find((l) => l.id === id);
export const partOf = (id) => parts.find((p) => p.id === lesson(id).part);
