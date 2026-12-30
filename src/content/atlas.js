// Everything that Cloudflare offers, in plain words. For each product: what it is, when you
// would want it, when to leave it alone, and what you may know it as from somewhere else.
// `docs` is a path on developers.cloudflare.com. A test compares them with the list of
// products in Cloudflare's own documentation.

const P = (name, docs, is, want, not, more = {}) => ({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name, docs, is, want, not, ...more });

export const atlas = [
  {
    id: 'way-in',
    title: 'Domains and encryption',
    say: 'Names, addresses and certificates. What happens before the first byte of your site.',
    products: [
      P('DNS', '/dns/', 'The phone book for your domain. It turns a name into an address.', 'You have a domain. Everything else here begins with this.', 'You never quite leave it alone. But a record that is not proxied (a grey cloud) gets the phone book and nothing else: no cache, no firewall.', { like: 'Amazon Route 53', lesson: 'dns', words: 'domain nameserver records dnssec cname subdomain a record txt mx ns zone' }),
      P('Registrar', '/registrar/', 'The shop where you buy and renew a domain name, at the price that the registry asks.', 'You want your domain and its settings in one place, with no surprise at the renewal.', 'Your domain must be able to use the nameservers of another company. Domains bought here use Cloudflare’s.', { like: 'Namecheap, GoDaddy', words: 'buy domain renew' }),
      P('SSL/TLS', '/ssl/', 'The lock in the browser. Certificates between visitors and Cloudflare, and the settings for the way from Cloudflare to your server.', 'Always. The first half works by itself. Look at the second half once, and choose “Full (strict)”.', 'Never. But do not choose “Flexible” because it is easy: half of the way is then readable by anybody.', { like: 'Let’s Encrypt, AWS Certificate Manager', lesson: 'tls', words: 'https certificate encryption' }),
      P('Argo Smart Routing', '/argo-smart-routing/', 'Finds a faster way through the network between Cloudflare’s city and your server, around the traffic jams.', 'Your visitors are far from your server and most answers cannot be cached.', 'Nearly everything comes from the cache, or your visitors live near your server. You would pay for a shortcut nobody drives.', { note: 'costs extra', words: 'latency routing faster' }),
      P('Spectrum', '/spectrum/', 'Cloudflare in front of things that are not websites: a game server, SSH, a mail server, anything on TCP or UDP.', 'You run something that is not HTTP and gets attacked, or is slow from far away.', 'It is a website. The normal proxy does more, and is free.', { note: 'Pro: SSH and Minecraft. All other ports: Enterprise', like: 'AWS Global Accelerator', words: 'tcp udp game minecraft ssh' }),
      P('DNS Firewall', '/dns/dns-firewall/', 'A shield and a cache in front of nameservers that you run yourself.', 'You are a hosting company or a university with nameservers of your own.', 'You use Cloudflare’s DNS for your domain. It is protected already.', { note: 'Enterprise', words: 'nameserver ddos' }),
      P('Internal DNS', '/dns/internal-dns/', 'A phone book that only your own network can read.', 'Your internal tools have names, and those names should not be known outside.', 'You have one server and one tunnel. A tunnel with a login needs no second phone book.', { note: 'Enterprise', words: 'private hostname split horizon' }),
      P('BYOIP', '/byoip/', 'Bring your own addresses: Cloudflare announces a range of IP addresses that belongs to you.', 'Customers have your addresses in their firewalls and cannot change them.', 'You do not own a range of addresses. Most people do not.', { note: 'Enterprise', words: 'ip prefix bgp bring your own' }),
      P('Keyless SSL', '/ssl/keyless-ssl/', 'Cloudflare answers for your site, but the private key never leaves your own building.', 'A regulator or a bank says that the key may not be anywhere else.', 'Nobody has asked you for this. Every new visitor waits for a trip to your key server.', { note: 'Enterprise', words: 'private key hsm' }),
      P('Data Localization Suite', '/data-localization/', 'Decides in which part of the world your traffic is decrypted, and where its logs are kept.', 'A law or a contract says “only in the EU”, and somebody checks.', 'You want it to be safe rather than sorry. It has a price: visitors elsewhere are served from further away.', { note: 'Enterprise, costs extra', words: 'gdpr region eu residency compliance' }),
      P('China Network', '/china-network/', 'Data centers in mainland China, run by a partner.', 'A real share of your visitors is in mainland China, and you have the licence that is needed there.', 'You have a few visitors there. The paperwork takes longer than the technology.', { note: 'Enterprise, costs extra', words: 'icp mainland' }),
    ],
  },
  {
    id: 'fast',
    title: 'Cache and speed',
    say: 'Fewer trips, shorter trips, smaller parcels.',
    products: [
      P('Cache / CDN', '/cache/', 'Keeps copies of your answers in the cities where people ask for them.', 'The same thing is asked for more than once. It is the largest win for the least work.', 'Every answer is different for every person. Then cache the parts that are not.', { like: 'Amazon CloudFront, Fastly', lesson: 'cache', words: 'cdn content delivery copies slow faster speed' }),
      P('Cache Rules', '/cache/how-to/cache-rules/', 'Your own words about what is kept, for how long, and what counts as the same question.', 'The standard behaviour (files yes, pages no) does not fit your site.', 'Your server can send a good `Cache-Control` header itself. One place for the truth is better than two.', { lesson: 'stale', words: 'ttl cache key purge html stale' }),
      P('Tiered Cache', '/cache/how-to/tiered-cache/', 'Cities ask a larger city before they ask your server.', 'Your visitors are all over the world and your server hears the same question too often. The smart kind is free.', 'Hardly ever. It is one switch.', { lesson: 'tiers', words: 'origin shield' }),
      P('Cache Reserve', '/cache/advanced-configuration/cache-reserve/', 'A cellar behind the caches. Things that nobody has asked for in weeks stay there instead of being thrown out.', 'You have a very large library that is rarely read, and every trip to your server costs money.', 'Your popular files stay in the cache anyway. You pay for the cellar and for each visit to it.', { note: 'costs extra', lesson: 'tiers', words: 'long tail archive' }),
      P('Smart Shield', '/smart-shield/', 'A bundle for the way to your server: tiered cache, fewer connections, health checks, and more on the larger plans.', 'Your server is weak or expensive, and you would like one place for everything that spares it.', 'You already have the pieces that you need. It is mostly a new name for them.', { words: 'origin protection bundle' }),
      P('Images', '/images/', 'Makes the right size and format of a picture when somebody asks for it.', 'You have one large original and phones, tablets and laptops that each want their own.', 'You have twelve pictures. Make three sizes of each on your own computer, once.', { like: 'Cloudinary, imgix', words: 'resize webp avif thumbnail photo' }),
      P('Speed and Observatory', '/speed/', 'Tests your pages the way a browser sees them, and suggests settings that would help.', 'You suspect that your site is slow and have no numbers yet.', 'You need to know why one request was slow. That is a question for traces.', { like: 'Lighthouse, PageSpeed Insights', words: 'performance core web vitals test' }),
      P('Web Analytics', '/web-analytics/', 'Counts visitors and measures how fast pages felt, without cookies.', 'You want to know which pages people read, and you do not want a cookie banner for it.', 'You need funnels, campaigns or people over time. It does not follow anybody, on purpose.', { like: 'Plausible, Google Analytics', words: 'visitors statistics cookies' }),
      P('Zaraz', '/zaraz/', 'Runs other companies’ scripts (analytics, ads, chat) on Cloudflare instead of in your visitor’s browser.', 'Marketing has asked for the ninth script and the page has become slow.', 'You have one small script, or none. None is faster.', { like: 'Google Tag Manager', words: 'tag manager third party marketing' }),
      P('Google tag gateway', '/google-tag-gateway/', 'Serves Google’s advertising tags from your own domain.', 'You buy Google Ads and need better measurements.', 'You do not buy Google Ads.', { words: 'ads measurement' }),
      P('Automatic Platform Optimization', '/automatic-platform-optimization/', 'Keeps whole WordPress pages in the cache, and forgets them when you publish.', 'Your site is WordPress and you do not want to write cache rules.', 'It is not WordPress.', { note: 'costs extra on the free plan', words: 'wordpress apo blog' }),
      P('Waiting Room', '/waiting-room/', 'A line in front of your site, with an honest estimate of how long it takes.', 'Tickets go on sale at ten, and the shop behind can serve two hundred people at once.', 'The page could be cached. Then nobody has to wait at all.', { note: 'Business plans', like: 'Queue-it', lesson: 'capstone', words: 'queue tickets sale virtual line' }),
    ],
  },
  {
    id: 'rules',
    title: 'Rules',
    say: 'Small changes without a program. If a rule can do it, you have less to maintain.',
    products: [
      P('Redirect Rules', '/rules/url-forwarding/', 'Sends visitors from an old address to a new one.', 'You moved a page, or `www` should lead to the name without it.', 'The answer depends on data. Then it is a Worker.', { words: '301 302 url forwarding moved page rules www https' }),
      P('Transform Rules', '/rules/transform/', 'Changes the address or the headers of a request before your server sees it, or of the answer before the visitor sees it.', 'You want security headers on every page and cannot touch the old software.', 'You want to change the text of the page. That is a Worker.', { words: 'headers rewrite hsts csp' }),
      P('Configuration Rules', '/rules/configuration-rules/', 'Turns a Cloudflare setting on or off for some addresses only.', 'One corner of your site needs different treatment, such as an old API that breaks with a feature.', 'The whole site needs it. Then change the setting.', { words: 'settings per path' }),
      P('Origin Rules', '/rules/origin-rules/', 'Sends some requests to another server, another port, or under another name.', '`/shop` lives with another company, or your server listens on port 8443.', 'You want two servers to share the work. That is load balancing.', { words: 'host header port sni backend' }),
      P('Compression Rules', '/rules/compression-rules/', 'Chooses how answers are squeezed on the way to the browser.', 'You have measured, and want a certain method for certain files.', 'You have not measured. The standard is good.', { words: 'brotli gzip zstandard' }),
      P('Snippets', '/rules/snippets/', 'A few lines of JavaScript that run on matching requests, without deploying a Worker.', 'A rule is almost enough, and you need one `if` more.', 'You need storage, other services or more than a few lines. Then it is a Worker.', { note: 'paid plans', like: 'CloudFront Functions', words: 'javascript small edge' }),
      P('Cloud Connector', '/rules/cloud-connector/', 'Sends some addresses to a storage bucket in another cloud.', 'Your pictures live in S3 today and should appear under your own domain.', 'You could move the bucket. Then you also stop paying for every byte that leaves.', { words: 's3 azure blob gcs bucket' }),
      P('Ruleset Engine', '/ruleset-engine/', 'The machine that all of these rules run on, and the language they are written in.', 'You manage rules with Terraform or the API, and want to know the order in which they run.', 'You click together two rules a year.', { lesson: 'rules', words: 'expression wirefilter phases order' }),
    ],
  },
  {
    id: 'guard',
    title: 'Security for your site',
    say: 'For sites that everybody may visit. For tools that only your team may visit, look further down.',
    products: [
      P('WAF', '/waf/', 'The guard at the door. Reads every request and stops those that look like an attack, or that match your own rules.', 'You have a site on the internet. The scanners come on the first day.', 'Never. But it is no excuse for code that trusts what it is sent.', { like: 'AWS WAF, ModSecurity', lesson: 'rules', words: 'firewall sql injection xss custom rules managed country block ip hacked hacker attack wordpress login protect geoblock' }),
      P('Response firewall', '/waf/response-firewall/', 'The guard on the way out. Reads what your site answers, and stops what should not leave.', 'Your server sometimes shows its error pages to the whole world.', 'As a repair. It buys you the time to repair the page itself.', { words: 'data leak stack trace error page outgoing headers' }),
      P('Autonomous WAF', '/waf/', 'Watches for minutes that are not like your other minutes, asks a language model what it is, and suggests a rule.', 'You have many sites, and nobody who looks at graphs at night.', 'You have not switched on the managed rules yet. They are there today, and they stop most of it.', { note: 'closed beta, Enterprise', words: 'ai detection anomaly automatic rules llm' }),
      P('Rate limiting', '/waf/rate-limiting-rules/', '“At most ten of these per minute.”', 'You have a login, a search, or anything that costs you something each time.', 'You need an exact count, such as credits that people have paid for. Count those in a Durable Object.', { lesson: 'ratelimit', words: 'throttle brute force 429 login abuse limit too many requests' }),
      P('DDoS Protection', '/ddos-protection/', 'Recognises floods of traffic and throws them away, close to where they start.', 'It is on, on every plan, and it does not cost more when you are attacked.', 'Never. But it cannot help if attackers know the address of your server. Hide it behind a tunnel.', { like: 'AWS Shield', lesson: 'ddos', words: 'flood attack botnet' }),
      P('Bots', '/bots/', 'Estimates how likely it is that a request came from a program, and lets you decide what follows.', 'Programs buy your tickets, copy your prices, or try stolen passwords.', 'Your traffic is an API. Programs are your customers there.', { lesson: 'ddos', words: 'scraper crawler score bot management' }),
      P('Account Abuse Protection', '/bots/account-abuse-protection/', 'Looks at logins and new accounts over weeks, and says which ones are not like people.', 'Somebody opens accounts by the thousand, or takes over those of your members.', 'You have fifty sign-ups a week. Turnstile is enough.', { note: 'early access, Enterprise', words: 'fake accounts account takeover fraud signup credential stuffing' }),
      P('Turnstile', '/turnstile/', 'Proves that there is a person at a form, mostly without asking them anything.', 'You have a form that programs fill in: sign up, contact, comment.', 'You forget the second half. Your server must check the token, or the widget is decoration.', { like: 'reCAPTCHA, hCaptcha', lesson: 'ddos', words: 'captcha form spam human recaptcha hcaptcha bots' }),
      P('Challenges', '/cloudflare-challenges/', 'The page that says “just a moment” while it tests a browser.', 'You suspect a request, but not enough to refuse it.', 'The visitor is a program that should be there, such as an app or a webhook. It cannot solve a page.', { words: 'just a moment interstitial managed challenge' }),
      P('API Shield', '/api-shield/', 'Learns what your API looks like, and refuses calls that do not fit its description.', 'You have a large API, a schema for it, and more than one team.', 'You have five endpoints. Check the input in your own code.', { note: 'Enterprise, costs extra', words: 'openapi schema validation mtls endpoint' }),
      P('Client-side security', '/client-side-security/', 'Watches the scripts that run in your visitors’ browsers, and tells you when one changes.', 'People type card numbers on your pages, and other companies’ scripts run on them too.', 'You load no scripts from others. Then keep it that way.', { words: 'page shield supply chain magecart csp scripts' }),
      P('Leaked credentials detection', '/waf/detections/leaked-credentials/', 'Notices when somebody logs in with a password that is known from a leak.', 'You keep passwords yourself.', 'People log in with another service, or with a passkey.', { words: 'password stuffing breach' }),
      P('Malicious uploads detection', '/waf/detections/malicious-uploads/', 'Looks into files on their way to your server.', 'Strangers send you documents.', 'Nobody uploads anything.', { note: 'Enterprise, costs extra', words: 'virus malware upload scan' }),
      P('AI Security for Apps', '/waf/detections/ai-security-for-apps/', 'Reads the questions that people send to your language model, and marks tricks and private data.', 'Strangers talk to a model of yours, and the model can do things.', 'It is your only defence. Limit what the model is able to do first.', { note: 'Enterprise, costs extra', lesson: 'agents', words: 'prompt injection llm firewall for ai pii' }),
      P('Fraud Detection', '/bots/additional-configurations/sequence-rules/', 'Rules about order and time: nobody pays before they have opened the shop.', 'Programs go straight to your checkout.', 'People reach that page from a link in an email as well.', { note: 'Enterprise', words: 'sequence account takeover' }),
      P('AI Crawl Control', '/ai-crawl-control/', 'Shows which AI companies read your site, and lets you decide who may.', 'You write for a living, or simply wonder who all these visitors are.', 'You want the models to know you. Some sites do.', { lesson: 'ddos', words: 'gptbot crawler robots.txt pay per crawl scraping' }),
      P('Security Center', '/security-center/', 'A list of what looks forgotten: records that lead nowhere, settings that are open, pages that imitate you.', 'You have inherited an account and do not know what is in it.', 'You expect it to fix anything. It points.', { words: 'insights audit phishing brand' }),
      P('DMARC Management', '/dmarc-management/', 'Shows who sends email in your name.', 'You have a domain, even one that sends no email. Those are imitated most.', 'Hardly ever. Start by watching, and refuse later.', { words: 'email spoofing spf dkim' }),
    ],
  },
  {
    id: 'code',
    title: 'Code',
    say: 'Start with a Worker. Come here again when you know what it is missing.',
    products: [
      P('Workers', '/workers/', 'Your program, started in the city where the question arrives. No server to look after.', 'You write anything new: an API, a site, a small thing between two others.', 'It needs gigabytes of memory, a program written for Linux, or many minutes of pure calculation for one answer.', { like: 'AWS Lambda, Deno Deploy, Vercel Functions', lesson: 'worker', words: 'serverless function edge javascript typescript python heroku vercel lambda backend api server functions code' }),
      P('Static Assets', '/workers/static-assets/', 'The finished files of your site, delivered next to your Worker. Requests for them are free.', 'You have a site with pages, styles and pictures.', 'The files belong to your visitors, not to your program. Those go to R2.', { like: 'Netlify, Vercel, GitHub Pages', lesson: 'assets', words: 'website hosting html react vue astro frontend heroku netlify vercel hosting files images css spa', extra: true }),
      P('Pages', '/pages/', 'The older way to host a site. It still works, and is still looked after.', 'You already have a project there.', 'You begin something new. Cloudflare’s own advice is to start with Workers.', { like: 'Netlify, GitHub Pages', lesson: 'assets', words: 'website hosting jamstack' }),
      P('Queues', '/queues/', 'A line for work. Your visitor gets an answer now, and the work is done after it.', 'Something is slow or may fail: emails, thumbnails, calls to another company.', 'The visitor needs the result in this answer.', { like: 'Amazon SQS, RabbitMQ', lesson: 'queues', words: 'message background job async retry rabbitmq sqs' }),
      P('Workflows', '/workflows/', 'A program with several steps that remembers where it was, for minutes or for weeks.', 'Step three may fail an hour after step one, or a person has to say yes in between.', 'It is one step. A queue is simpler.', { like: 'AWS Step Functions, Temporal', lesson: 'workflows', words: 'durable execution long running steps orchestration' }),
      P('Cron Triggers', '/workers/configuration/cron-triggers/', 'Starts your Worker by the clock.', 'Something happens every night.', 'It should happen at a different time for each customer. Give each of them a Durable Object with an alarm.', { like: 'cron, EventBridge Scheduler', lesson: 'cron', words: 'schedule timer nightly cron job every hour', extra: true }),
      P('Containers', '/containers/', 'A Linux program in a box, started by your Worker when it is needed.', 'You have software that cannot be a Worker: FFmpeg, an old Python service, something that wants four processors.', 'It would fit in a Worker. A container takes seconds to start, a Worker takes milliseconds.', { note: 'Workers Paid', like: 'AWS Fargate, Google Cloud Run', words: 'docker linux image vm heroku fly python java php' }),
      P('Sandboxes', '/sandbox/', 'A closed room for code that you did not write.', 'A model writes programs for you, or your users do, and somebody has to run them.', 'You wrote the code yourself.', { note: 'Workers Paid', like: 'E2B', lesson: 'agents', words: 'untrusted code execution isolation ai generated' }),
      P('Dynamic Workers', '/dynamic-workers/', 'Your Worker starts other Workers, from code that arrives while it runs.', 'You need the closed room for a moment only, and JavaScript is enough.', 'You know the code before you deploy. Then use a service binding.', { words: 'code mode eval isolate runtime' }),
      P('Placement', '/workers/configuration/placement/', 'Runs your Worker near your database instead of near your visitor.', 'One request asks a far away database several times.', 'It asks once, or not at all. Then stay near the visitor.', { lesson: 'placement', words: 'smart placement region' }),
      P('Builds', '/workers/ci-cd/builds/', 'Builds and deploys your Worker when you push to Git.', 'You have no such thing yet.', 'You have something that works, such as GitHub Actions. Let it call Wrangler.', { like: 'Vercel, GitHub Actions', words: 'ci cd deploy git preview' }),
      P('Browser Run', '/browser-run/', 'A real Chrome that your Worker can steer.', 'You need a PDF, a screenshot, or a page that only exists after its scripts have run.', 'You only need the HTML. `fetch` is a thousand times cheaper.', { like: 'Browserless, Puppeteer on your server', words: 'headless puppeteer playwright screenshot pdf scrape' }),
      P('Email Service', '/email-service/', 'Sends email from your program, and passes on or reads what arrives.', 'Your app confirms orders, or `hello@` should land in your own mailbox.', 'You send newsletters to thousands. It is for messages that one person is waiting for.', { note: 'sending to anybody needs Workers Paid', like: 'Amazon SES, Resend, Postmark', words: 'mail smtp transactional routing inbox send receive newsletter contact form forward' }),
      P('Flagship', '/flagship/', 'Switches in your program that you can turn without deploying.', 'You want a new feature for one visitor in twenty, or a way to turn it off at night.', 'You have one switch. A value in KV does that.', { note: 'beta', like: 'LaunchDarkly', lesson: 'deploys', words: 'feature flags rollout experiment' }),
      P('Artifacts', '/artifacts/', 'Storage that speaks Git. Make a repository for each user, or for each conversation.', 'Your program, or an agent, produces files that need a history.', 'It is your own code. Keep that where your team works.', { words: 'git repository version control agents' }),
      P('Workers for Platforms', '/cloudflare-for-platforms/workers-for-platforms/', 'Your customers write Workers, and you run them.', 'You build a product that people extend with their own code.', 'You have a few customers with special wishes. An `if` is cheaper.', { note: 'costs extra', words: 'multi tenant dispatch user code' }),
      P('Cloudflare for SaaS', '/cloudflare-for-platforms/cloudflare-for-saas/', 'Your customers use their own domain for your product, with a certificate.', '`shop.their-name.com` should show your software.', 'They are happy with `their-name.your-app.com`. That needs one record.', { like: 'Vercel custom domains', words: 'custom hostnames vanity domain tenant' }),
    ],
  },
  {
    id: 'store',
    title: 'Storage and databases',
    say: 'The question is never “which is best?” but “who asks, how often, and does everybody have to agree?”',
    products: [
      P('KV', '/kv/', 'A list of names and values, copied to every city. Quick to read anywhere, up to a minute behind after a change.', 'Settings, translations, redirects: read all the time, changed now and then.', 'Two people may change it in the same second, or a counter. It will lose one of them.', { like: 'a read-only Redis near everybody', lesson: 'kv', words: 'key value config cache redis session settings' }),
      P('R2', '/r2/', 'A place for files of any size. Nobody charges you when they are read.', 'Pictures, videos, backups, uploads.', 'Thousands of tiny values that change often. Each write is an operation that you pay for.', { like: 'Amazon S3', lesson: 'r2', words: 'object storage bucket files upload egress s3 photos videos backup storage aws' }),
      P('D1', '/d1/', 'A database that you ask questions in SQL.', 'Your data has relations: customers, orders, comments. Most apps do.', 'It will grow past ten gigabytes in one piece, or must take thousands of writes a second. Split it, or bring Postgres.', { like: 'SQLite, Amazon RDS, Turso', lesson: 'd1', words: 'sql sqlite database relational users orders tables' }),
      P('Durable Objects', '/durable-objects/', 'A tiny server with a memory, of which there is exactly one for each name.', 'Everybody has to agree: a seat, a chat room, a document, a game.', 'Everybody only reads. One object is in one place, and one line.', { like: 'actors in Erlang or Orleans', lesson: 'objects', words: 'websocket realtime coordination lock actor stateful chat game multiplayer counter booking' }),
      P('Hyperdrive', '/hyperdrive/', 'Keeps connections to your own database open, so that your Worker does not have to say hello every time.', 'You have Postgres or MySQL somewhere, and it stays there.', 'You have no database yet. Look at D1 first.', { like: 'PgBouncer, RDS Proxy', lesson: 'hyperdrive', words: 'postgres mysql connection pool neon supabase planetscale' }),
      P('Vectorize', '/vectorize/', 'Finds things that mean something similar.', 'You search text by meaning and want to build each part yourself.', 'You simply want search over your documents. AI Search does the parts for you.', { like: 'Pinecone, pgvector', lesson: 'rag', words: 'vector database embeddings similarity' }),
      P('K2', '/k2/', 'A log that is written at the end and read from anywhere. Several readers, each with its own place in it.', 'Three services all want to hear about every order, and a new one wants to begin from last week.', 'One reader, and each message is done when it is done. That is a queue.', { note: 'beta, Workers Paid', like: 'Apache Kafka, Amazon Kinesis', words: 'stream events log kafka' }),
      P('Basin', '/basin/', 'For questions about millions of rows: collect events, keep them as tables in R2, and ask in SQL.', 'You want to know something about last year, and it would hurt your database to ask.', 'You have ten thousand rows. D1 answers that before you have finished reading this.', { like: 'Snowflake, BigQuery', words: 'data warehouse iceberg pipelines catalog r2 sql analytics etl' }),
      P('Workers Analytics Engine', '/analytics/analytics-engine/', 'Your Worker writes down small measurements, as many as it likes, and you ask about them in SQL.', 'You want numbers for each customer, such as how much each has used.', 'Every single row counts, such as money. With many rows it keeps a sample.', { like: 'InfluxDB, CloudWatch metrics', lesson: 'observe', words: 'metrics time series usage billing' }),
      P('Secrets Store', '/secrets-store/', 'One place for passwords and keys that several Workers use.', 'The same key is in five Workers and has to change.', 'One Worker, one secret. `wrangler secret put` is enough.', { note: 'beta', like: 'AWS Secrets Manager, Vault', words: 'api key password environment' }),
      P('Federated credentials', '/workers/configuration/federated-credentials/', 'Your Worker proves who it is, and AWS, Google Cloud, OpenAI or Anthropic lets it in. There is no key.', 'You keep a key of another company in your secrets. It is good for ever, and it works from everywhere.', 'The other side cannot do it. Then a secret is right, and a date to change it.', { lesson: 'keys', words: 'oidc workload identity keyless aws openai anthropic gcp token' }),
      P('Workers VPC', '/workers-vpc/', 'Lets a Worker reach servers in your private network, through a tunnel.', 'Your data is in another cloud and has no public address, and should not get one.', 'It has a public API already.', { note: 'beta', like: 'AWS PrivateLink', lesson: 'tunnel', words: 'private network aws database cross cloud' }),
    ],
  },
  {
    id: 'mind',
    title: 'AI and agents',
    say: 'Begin with one question to one model. Most products need nothing further from this list.',
    products: [
      P('Workers AI', '/workers-ai/', 'Open models on Cloudflare’s own graphics cards, one line away from your Worker.', 'You want to sort, summarise, translate, transcribe, or search by meaning.', 'You need the very best model for hard thinking. Call that one, through AI Gateway.', { like: 'Amazon Bedrock, Replicate', lesson: 'ai', words: 'llm inference gpu llama whisper image generation' }),
      P('AI Gateway', '/ai-gateway/', 'One counter that every question to every model passes. It counts, remembers, limits, and asks somebody else when a model is down.', 'You pay for a model. Any model, from any company.', 'Hardly ever. It is one address to change.', { like: 'LiteLLM, OpenRouter', lesson: 'gateway', words: 'openai anthropic cost logging fallback cache' }),
      P('AI Search', '/ai-search/', 'Search by meaning over your documents, ready made.', 'You have documents, people have questions, and the parts in between do not interest you.', 'You need to decide how text is cut and ranked. Build it from Vectorize.', { like: 'Algolia, Amazon Kendra', lesson: 'rag', words: 'autorag rag retrieval semantic documents chatbot documents pdf knowledge' }),
      P('Agents', '/agents/', 'A kit for programs that decide what to do next, with a memory and a conversation that stays open.', 'The steps are not known before the question is.', 'You can draw the steps. Then write them down as a workflow. It is cheaper, and it does the same thing every time.', { like: 'LangGraph', lesson: 'agents', words: 'agent sdk mcp tools chat' }),
      P('Agent Memory', '/agent-memory/', 'Remembers facts about people and projects from one conversation to the next.', 'Your assistant asks everybody the same questions every day.', 'You know what is worth remembering. Then put it in a table.', { note: 'private beta', words: 'long term memory profile' }),
      P('Web Search', '/web-search/', 'Lets a model look things up on the internet.', 'Answers depend on what happened this week.', 'The answers are in your own documents.', { note: 'beta', like: 'Exa, Tavily', words: 'grounding internet results' }),
      P('Agent Readiness', '/agent-readiness/', 'Checks if a program that acts for a person can read and use your site.', 'You would like assistants to find your opening hours and book a table.', 'You would rather they stayed away. See AI Crawl Control.', { words: 'llms.txt seo discover' }),
      P('Monetization Gateway', '/monetization-gateway/', 'Asks for money before it answers, and the program on the other side pays.', 'You sell data or an API to other people’s agents.', 'You sell to people. They want a checkout. For now, buyer and seller must both be in the United States.', { note: 'closed beta', words: 'x402 payment micropayment stablecoin' }),
      P('Wallets', '/wallets/', 'A purse for agents, with a limit that you set.', 'It does not exist yet, apart from the name that you can reserve.', 'You need something today.', { note: 'announced', words: 'payment stablecoin agent' }),
      P('Agent Lee', '/agent-lee/', 'An assistant inside the Cloudflare dashboard. It explains, looks up, and changes settings.', 'You know what you want, but not where the button is.', 'The change should be read by somebody else first. Then write it in Terraform.', { note: 'beta', words: 'dashboard assistant copilot' }),
    ],
  },
  {
    id: 'live',
    title: 'Video and live media',
    say: 'Things that move while you watch them.',
    products: [
      P('Stream', '/stream/', 'You give it a video, it plays everywhere.', 'You have videos, recorded or live, and no wish to learn about codecs.', 'It is a ten second loop on the front page. Put that file in R2.', { like: 'Mux, Vimeo', words: 'video player live streaming hls encode' }),
      P('RealtimeKit', '/realtime/realtimekit/', 'Video calls for your app, with buttons and all.', 'Your app needs meetings by the end of the month.', 'You need an unusual room. Take the SFU and build it.', { like: 'Zoom SDK, Daily', words: 'video call meeting webrtc sdk' }),
      P('Realtime SFU', '/realtime/sfu/', 'Passes live sound and pictures from one person to many, with no opinion about what they mean.', 'You know WebRTC and want only the difficult part done for you.', 'You do not know WebRTC. Look at RealtimeKit.', { like: 'LiveKit, mediasoup', words: 'webrtc audio video voice' }),
      P('TURN Service', '/realtime/turn/', 'Helps two browsers talk to each other when a firewall stands between them.', 'You connect browsers directly, and for one in ten it does not work.', 'You use the SFU. It does not need this.', { like: 'coturn, Twilio TURN', words: 'webrtc nat stun peer' }),
      P('MoQ', '/moq/', 'A new way to send live media to very many people with very little delay.', 'You like to be early, and can live with a standard that is still being written.', 'Your show is next week. Take Stream.', { note: 'beta', words: 'media over quic low latency' }),
    ],
  },
  {
    id: 'people',
    title: 'Zero Trust for your team',
    say: 'What used to be the office network and a VPN. Cloudflare sells it together as “Cloudflare One”, and the free plan is enough for a small team.',
    products: [
      P('Tunnel', '/tunnel/', 'A connection from the inside out. Your server calls Cloudflare, and nobody can knock on its door.', 'You have a server of your own, at home, in the office or in a cloud.', 'You have no server.', { like: 'ngrok, Tailscale Funnel', lesson: 'tunnel', words: 'cloudflared expose localhost home server private origin ngrok raspberry pi port forwarding' }),
      P('Access', '/cloudflare-one/access-controls/policies/', 'A login in front of anything, checked for every request.', 'You have a tool that only your team may see.', 'It is the login for your customers. That belongs in your app.', { like: 'Google IAP, Okta in front of an app', lesson: 'access', words: 'zero trust sso login vpn replacement ztna password protect private page team internal staff' }),
      P('Gateway', '/cloudflare-one/traffic-controls/', 'Looks at where your team’s computers go, and refuses the dangerous places.', 'A click on a bad link should end harmlessly. Filtering names alone takes minutes to set up.', 'You want to watch what people read. Ask yourself if you would work there.', { like: 'Zscaler, Cisco Umbrella', words: 'dns filtering web proxy swg block malware' }),
      P('Package registry security', '/cloudflare-one/traffic-controls/http-policies/package-registry-security/', 'Sees which packages your computers download, and refuses some of them.', 'A poisoned package is in the news, and you have forty laptops and three build machines.', 'You are three people. Set `min-release-age` in `.npmrc`. It is one line.', { lesson: 'package', words: 'npm pypi supply chain malware dependencies cargo maven' }),
      P('Cloudflare One Client', '/cloudflare-one/team-and-resources/devices/cloudflare-one-client/', 'The small program on each laptop that connects it to all of this.', 'You protect what laptops do, or give them a way to things that are not websites.', 'You only protect web tools. A browser is enough for those.', { like: 'a VPN client', words: 'warp device agent laptop' }),
      P('Mesh', '/mesh/', 'Servers, laptops and phones on one private network, wherever they are.', 'Your machines need to talk to each other directly, both ways.', 'People only need to open a web tool. Tunnel and Access do that with less.', { note: 'beta', like: 'Tailscale, WireGuard', words: 'vpn private network peer to peer warp connector' }),
      P('Access for Infrastructure', '/cloudflare-one/access-controls/applications/non-http/infrastructure-apps/', 'SSH with your company login, short lived certificates, and a record of every command.', 'Keys for your servers are on the laptops of people who left.', 'You have no servers to log into. That is a good place to be.', { like: 'Teleport', words: 'ssh keys bastion servers' }),
      P('Browser Isolation', '/cloudflare-one/remote-browser-isolation/', 'Opens a website on Cloudflare’s computer and shows you only the picture of it.', 'People must open links from strangers, or see data that may not be copied.', 'Everybody, all day. Use it for the risky tenth.', { note: 'costs extra', words: 'rbi remote browser phishing' }),
      P('Data Loss Prevention', '/cloudflare-one/data-loss-prevention/', 'Recognises card numbers, source code or health records on their way out.', 'You are responsible for data that would hurt people if it left.', 'You have not yet decided who may see it at all. That comes first.', { note: 'mostly Enterprise', words: 'dlp leak credit card sensitive' }),
      P('CASB', '/cloudflare-one/integrations/cloud-and-saas/', 'Looks into Google Workspace, Microsoft 365, GitHub and others, and reports what is shared with the whole world.', 'You have fifty people and nobody knows who shared which folder.', 'You are three people. Look yourself.', { words: 'saas security google drive microsoft 365 sharing' }),
      P('Digital Experience Monitoring', '/cloudflare-one/insights/dex/', 'Tells you if it is the laptop, the Wi-Fi, the internet, or the app.', '“It is slow” reaches you ten times a week from people at home.', 'They all sit in one room with you.', { words: 'dex helpdesk wifi slow employees' }),
      P('Email security', '/cloudflare-one/email-security/', 'Finds the emails that pretend to be your boss.', 'Your company pays invoices that arrive by email.', 'It is your private mailbox. Your provider does this.', { note: 'costs extra', like: 'Proofpoint, Mimecast', words: 'phishing business email compromise area 1' }),
      P('AI controls', '/cloudflare-one/access-controls/ai-controls/', 'One door for the tools that your team’s AI assistants may use, with a login and a record.', 'Assistants at work read your tickets and your database over MCP.', 'It is only you and your own laptop.', { lesson: 'agents', words: 'mcp portal shadow ai governance' }),
      P('Cloud Workload Security', '/cloudflare-one/cloud-workload-security/', 'Checks changes to your cloud before your cloud hears of them.', 'One wrong command could make a storage bucket public, or delete it, and agents type commands too.', 'Everything goes through reviewed Terraform and nobody has another key.', { note: 'beta', words: 'aws api guardrail cws' }),
    ],
  },
  {
    id: 'network',
    title: 'Company networks',
    say: 'For companies that own networks, not only websites. If you are reading this to build an app, you can skip it with a good conscience.',
    products: [
      P('Magic Transit', '/magic-transit/', 'All traffic to your data center goes through Cloudflare first, whatever kind it is.', 'You own addresses and a building with machines in it, and it gets attacked.', 'You have a website.', { note: 'Enterprise', words: 'ddos bgp data center gre' }),
      P('Cloudflare WAN', '/cloudflare-wan/', 'Connects offices, data centers and clouds through Cloudflare instead of rented lines.', 'You pay a phone company for private lines between twelve offices.', 'You have one office, or none.', { note: 'Enterprise', like: 'MPLS, SD-WAN', words: 'magic wan office branch ipsec' }),
      P('Cloudflare One Appliance', '/cloudflare-wan/configuration/appliance/', 'The box in the office that makes that connection by itself.', 'You connect offices where nobody knows how to configure a router.', 'Your router can speak IPsec and somebody can speak router.', { note: 'Enterprise', words: 'hardware connector router' }),
      P('Cloudflare Network Firewall', '/cloudflare-network-firewall/', 'A firewall for whole networks that is not a box in your building.', 'You have Magic Transit or WAN, and the box is full.', 'You protect a website. That is the WAF.', { note: 'Enterprise', like: 'Palo Alto, Fortinet', words: 'magic firewall packet filter' }),
      P('Network Interconnect', '/network-interconnect/', 'A cable from your data center to Cloudflare’s.', 'You send so much that the public internet is the weak part.', 'A tunnel is fast enough. It usually is.', { note: 'Enterprise', like: 'AWS Direct Connect', words: 'cni peering private link' }),
      P('Network Flow', '/network-flow/', 'Your routers report what they carry, and Cloudflare shows it to you and warns of attacks.', 'You run routers and cannot see what goes through them.', 'You run no routers.', { words: 'netflow sflow magic network monitoring' }),
      P('Multi-Cloud Networking', '/changelog/product/multi-cloud-networking/', 'Finds and connects your networks in AWS, Azure and Google.', 'Three clouds, three teams, and addresses that overlap.', 'One cloud.', { note: 'Enterprise', words: 'vpc aws azure gcp transit gateway' }),
    ],
  },
  {
    id: 'run',
    title: 'Operations and monitoring',
    say: 'Changing things without fear, and knowing what happened.',
    products: [
      P('Load Balancing', '/load-balancing/', 'Sends visitors to a server that works, and shares the work between several.', 'You have two servers, and one of them will stop some night.', 'You have one server, or only Workers. They need no such thing.', { note: 'costs extra', like: 'AWS ELB, HAProxy', lesson: 'failover', words: 'failover pool origin high availability down backup second server' }),
      P('Health Checks', '/health-checks/', 'Knocks on your server every minute and tells you when nobody answers.', 'You would like to know it before your visitors do.', 'You have a load balancer. It knocks already.', { note: 'paid plans', like: 'Pingdom, UptimeRobot', lesson: 'failover', words: 'uptime monitor ping down outage check alive' }),
      P('Always Online', '/cache/how-to/always-online/', 'Shows a copy from the Internet Archive when your server is gone.', 'Your site is mostly text, and an old page is better than none.', 'People do things on your site. An old page of a shop is a lie.', { lesson: 'failover', words: 'offline archive wayback down' }),
      P('Observability', '/observability/', 'Logs and traces: what your Worker did, how long each part took, and where it broke.', 'You have something in production. Turn it on before you need it.', 'Never. But keep a sample when you are large, because it is priced by the gigabyte.', { like: 'Datadog, Honeycomb', lesson: 'observe', words: 'logs traces debug tail opentelemetry errors debugging sentry datadog monitoring' }),
      P('Alerts', '/notifications/', 'Sends you a message when a number leaves the range that you gave it.', 'Something can break while you sleep. Certificates, budgets, error rates.', 'You would not do anything about it. An alert that nobody acts on teaches everybody to ignore alerts.', { like: 'PagerDuty rules, CloudWatch alarms', lesson: 'observe', words: 'notification email webhook slo budget' }),
      P('Analytics', '/analytics/', 'The charts in the dashboard: requests, bytes, threats, how much came from the cache.', 'You want to see what is going on.', 'You want them in your own chart. That is the GraphQL API.', { words: 'dashboard charts traffic' }),
      P('GraphQL Analytics API', '/analytics/graphql-api/', 'The same numbers, for your own programs.', 'You already have a wall with charts.', 'You look once a month.', { words: 'api grafana metrics query' }),
      P('Logpush', '/logs/logpush/', 'Sends every log line to a place of your choice.', 'Your company keeps logs somewhere already, or must keep them for a year.', 'You are looking for one bug. Look in Observability.', { like: 'Fluentd', words: 'siem splunk s3 export logs' }),
      P('Terraform', '/terraform/', 'Your settings as a file: read, reviewed, undone.', 'More than one person changes settings, or you have asked yourself who did this.', 'It is your first evening. Click, look, and write it down when it stays.', { like: 'CloudFormation', lesson: 'terraform', words: 'infrastructure as code iac' }),
      P('Pulumi', '/pulumi/', 'The same idea as Terraform, in a programming language.', 'Your team writes TypeScript all day and wants loops that look like loops.', 'You have no preference. More examples exist for Terraform.', { like: 'AWS CDK', words: 'infrastructure as code typescript' }),
      P('Wrangler', '/workers/wrangler/', 'The command for Workers: try it on your computer, deploy it, look at its logs.', 'You write Workers.', 'You manage DNS or firewall rules. That is `cf` or Terraform.', { lesson: 'worker', words: 'cli deploy dev command line', extra: true }),
      P('Cloudflare CLI', '/cf/', 'One command, `cf`, for everything in your account, Workers included.', 'You live in a terminal, or an agent does it for you.', 'Your project uses Wrangler and works. Both exist side by side.', { words: 'cli command line cf' }),
      P('API and SDKs', '/api/', 'Everything that the dashboard can do, for your own program. With libraries for TypeScript, Python and Go.', 'You build something on top of Cloudflare.', 'You want your settings in a file. Terraform has thought about the hard part already.', { words: 'rest api sdk python go typescript token' }),
      P('Version Management', '/version-management/', 'A test copy of your domain’s settings, and a way back.', 'A wrong rule on your domain costs a lot of money each minute.', 'You have Terraform and a second domain to try things on.', { note: 'Enterprise', lesson: 'terraform', words: 'staging zone settings rollback' }),
      P('Rules simulator', '/rules/simulator/', 'Send a pretend request and see which rules it meets.', 'A visitor is blocked and you have forty rules.', 'You want to know what happened to a real one. Look in Security Events.', { lesson: 'rules', words: 'trace debug which rule' }),
      P('Audit Logs', '/fundamentals/account/account-security/review-audit-logs/', 'Who changed what, and when.', 'Something is different today and nobody has done anything.', 'Never. It is on.', { like: 'AWS CloudTrail', lesson: 'terraform', words: 'history who changed' }),
      P('Network Error Logging', '/network-error-logging/', 'Browsers tell you when they could not reach you at all.', 'People say that they cannot open your site, and your own logs are empty.', 'You want to know about errors in your program.', { words: 'nel browser report unreachable' }),
      P('Tenant', '/tenant/', 'Makes accounts for your customers, for partners who resell Cloudflare.', 'You are such a partner.', 'You are not.', { note: 'partners', words: 'reseller partner provisioning' }),
    ],
  },
  {
    id: 'everybody',
    title: 'Free for everybody',
    say: 'Free things for people without a website, and building blocks for privacy.',
    products: [
      P('1.1.1.1', '/1.1.1.1/', 'A phone book of the internet that you can use at home. It is quick, and it promises to forget what you asked.', 'You would rather not have your internet provider know every name you look up.', 'At work, where names inside the company come from the company’s own phone book.', { like: 'Google 8.8.8.8, Quad9', lesson: 'dns', words: 'resolver dns home family' }),
      P('WARP', '/warp-client/', 'An app that encrypts what leaves your phone or laptop.', 'You use the Wi-Fi in trains and cafés.', 'You want to appear to be in another country. It does not do that.', { like: 'a VPN, but not to hide where you are', words: 'vpn app phone' }),
      P('Radar', '/radar/', 'What the internet is doing right now: outages, attacks, which browsers, which countries.', 'Something is down and you wonder if it is only you. Or you are curious.', 'You want to know about your own site.', { words: 'internet outage statistics trends url scanner' }),
      P('Privacy Pass', '/privacy-pass/', 'Lets somebody prove that they were checked before, without saying who they are.', 'You design systems where people should not be recognised.', 'You want to protect a form. Turnstile is simpler.', { words: 'token anonymous standard' }),
      P('Privacy Proxy', '/privacy-proxy/', 'Hides your users’ addresses from the sites they visit.', 'You make a browser or an operating system.', 'You want a VPN for yourself.', { note: 'Enterprise', words: 'masque relay ip hide' }),
      P('Oblivious HTTP', '/ohttp/', 'Splits a request so that one side knows who asked and the other knows what, and neither knows both.', 'Your app collects something delicate, and you would rather not know whose it is.', 'You need to know who it is.', { note: 'costs extra', words: 'ohttp relay gateway privacy' }),
      P('Key Transparency', '/key-transparency/', 'Checks that a messenger gives everybody the same keys, so that nobody can listen in between.', 'You build a messenger with encryption, or want to know how WhatsApp is checked.', 'You do not build a messenger.', { words: 'whatsapp e2ee auditor' }),
      P('Time Services', '/time-services/', 'The exact time, for computers.', 'You have machines whose clocks must agree.', 'Your computer already knows what time it is.', { like: 'pool.ntp.org', words: 'ntp nts roughtime clock' }),
      P('Randomness Beacon', '/randomness-beacon/', 'A new random number at fixed intervals, that everybody can check and nobody could know before.', 'You draw lots in public.', 'You need a secret. These numbers are public. Use `crypto.getRandomValues`.', { words: 'drand lottery random' }),
      P('Web3', '/web3/', 'Doors to IPFS and Ethereum, without running their software.', 'Your files live on IPFS and should open in a normal browser.', 'You are not sure that you need it.', { note: 'costs extra', words: 'ipfs ethereum blockchain' }),
      P('Network Quality', '/network-quality/', 'Lets an app measure how good its connection is.', 'Your app has to choose between a sharp picture and a smooth one.', 'You want to test your own line. Open speed.cloudflare.com.', { note: 'private beta', words: 'speed test latency jitter' }),
    ],
  },
];

/** Two that look alike, and the one question that decides. */
export const alike = [
  ['Workers', 'Containers', 'Can it be JavaScript, or something that compiles to WebAssembly?', 'Then Workers: it starts in milliseconds, in every city.', 'If it needs Linux, a big library or several processors, then a container.'],
  ['Workers', 'Pages', 'Is it a new project?', 'Then Workers. It can do everything that Pages does, and new things arrive there first.', 'If you already have a Pages project that works, let it work.'],
  ['KV', 'D1', 'Do you know the name of the thing that you are looking for?', 'Then KV: one name, one value, quick everywhere.', 'If you ask “all orders since Monday”, that is D1.'],
  ['D1', 'Durable Objects', 'Do people compete for the same thing in the same second?', 'If not, D1. It is easier to look into, and easier to move away from.', 'If they do, a Durable Object: one at a time, and each knows what the one before did.'],
  ['Queues', 'Workflows', 'Is it one job, or several that depend on each other?', 'One job: a queue. Failed messages come back by themselves.', 'Several steps, with waiting in between: a workflow. It remembers which are done.'],
  ['Queues', 'K2', 'Who reads it?', 'One reader, and the message is gone when it is done: a queue.', 'Several readers, or somebody who wants to read it again next week: K2.'],
  ['Vectorize', 'AI Search', 'Is the search itself what you want to be good at?', 'Then Vectorize. You decide how text is cut, compared and ranked.', 'If it is only something that has to work, AI Search.'],
  ['WAF', 'Access', 'May strangers use it?', 'Yes, but not every stranger: the WAF.', 'No, only people that you know: Access. No list of bad requests is as good as a login.'],
  ['Tunnel', 'Mesh', 'Who starts to talk?', 'People open a tool on a server: a tunnel. The server needs nothing else.', 'Machines talk to each other, in both directions: Mesh.'],
  ['Turnstile', 'Bots', 'Where is the trouble?', 'At one form: Turnstile, on any site, even one that is not behind Cloudflare.', 'Everywhere, also where nobody fills in anything: the bot products.'],
  ['Snippets', 'Workers', 'Does it have to remember or ask anything?', 'If not, and it is a few lines, a snippet. There is nothing to deploy.', 'If it does, a Worker.'],
  ['Terraform', 'Wrangler', 'Is it your program, or everything around it?', 'Your program and what it is connected to: Wrangler, from the same repository.', 'DNS, firewall rules, logins, tunnels: Terraform. Many teams use both, with this border between them.'],
];

export const products = atlas.flatMap((g) => g.products.map((p) => ({ ...p, group: g.id })));
export const product = (name) => products.find((p) => p.name === name);

const EMPTY = new Set('a an the to for of in on my i we our is are with and or it that want need how do can something like instead from have has make get when what which without me us their your too be if not does use using'.split(' '));
/** Words that fit to nearly everything. They only help when there is no better one. */
const WEAK = new Set('site website page pages web app cloudflare thing things people users'.split(' '));
const parts = (s) => (s ?? '').toLowerCase().split(/[^\p{L}\p{N}.]+/u).filter(Boolean);

/** Search by name, by need, or by the name of something from elsewhere. The best comes first. */
export function find(text) {
  const all = text.toLowerCase().match(/[\p{L}\p{N}.+-]+/gu) ?? [];
  const strong = all.filter((w) => !EMPTY.has(w) && !WEAK.has(w));
  const words = strong.length ? strong : all.filter((w) => !EMPTY.has(w)).length ? all.filter((w) => !EMPTY.has(w)) : all;
  if (!words.length) return products;
  const one = (p, w) => {
    const name = p.name.toLowerCase();
    if (name === w) return 9;
    if (name.startsWith(w)) return 7;
    if (parts(name).some((x) => x.startsWith(w))) return 6;
    if (parts(p.like).some((x) => x.startsWith(w))) return 5;
    if (parts(p.words).includes(w)) return 4;
    // "scraping" finds "scraper", and "photos" finds "photo".
    const root = w.length > 4 ? w.replace(/(ings?|ers?|ed|es|s)$/, '') : w;
    if (parts(p.words).some((x) => x.startsWith(root) || (root.length > 3 && x.length > 3 && root.startsWith(x)))) return 3;
    return w.length > 2 && parts(`${p.is} ${p.want}`).some((x) => x.startsWith(root)) ? 1 : 0;
  };
  return products.map((p) => {
    const hits = words.map((w) => one(p, w));
    const n = hits.filter(Boolean).length;
    // Whoever fits to every word comes before those who fit very well to one.
    return [n / words.length >= 0.5 ? n * 10 + hits.reduce((a, b) => a + b) : 0, p];
  }).filter(([s]) => s).sort((a, b) => b[0] - a[0]).map(([, p]) => p);
}
