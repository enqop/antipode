// The diagrams: how things work and how they connect.
//
// A diagram is a small map and one or more ways through it.
//   The map:  rows are separated by /, a dot is an empty place. Every word is a part from `kinds`.
//   A way:    [its name, ...steps], and a step is 'from > to | word on the arrow | one sentence'.
//             'from x to' is an arrow that does not arrive. '@part || sentence' stays where it is.
//   A heading:  '# words' before a step starts a group in the list of steps.
//   Names:    { key: 'kind|Other name' } when a part is needed twice, or has a better name here.
// An arrow goes along a row or a column with nothing in between, or to the next column.
// test/diagrams.test.mjs checks all of this.

/** Every part: its name, whose it is, and what it does. */
export const kinds = {
  visitor: ['Visitor', 'people', 'Somebody with a browser, somewhere in the world.'],
  friend: ['Another visitor', 'people', 'Somebody else, who wants the same thing.'],
  crowd: ['Many visitors', 'people', 'Hundreds of people at the same moment.'],
  you: ['You', 'people', 'You, or somebody in your team.'],
  team: ['Your team', 'people', 'The people who work on this with you.'],
  bank: ['The money', 'people', 'What the letter is really about.'],
  stranger: ['The stranger', 'bad', 'A program that knocks, reads the answer, and tries again.'],
  army: ['100,000 strangers', 'bad', 'Hijacked computers all over the world. Each of them is quiet.'],
  fake: ['A false name', 'bad', 'It looks like somebody you know. It is not.'],

  resolver: ['DNS resolver', 'far', 'It looks names up for you and remembers the answers, usually at your internet provider.'],
  dns: ['DNS', 'cloudflare', 'The phone book: a name goes in, an address comes out.'],
  edge: ['Data center nearby', 'cloudflare', 'One of Cloudflare’s computers, in the city of the visitor.'],
  edge2: ['Another city', 'cloudflare', 'A second data center, with its own cache.'],
  upper: ['Upper tier', 'cloudflare', 'One data center that asks your server for all the others.'],
  cache: ['Cache', 'cloudflare', 'Copies of answers, in the same city as the visitor.'],
  waf: ['Firewall', 'cloudflare', 'It looks at each request before anything else and stops what fits a rule.'],
  limit: ['Rate limit', 'cloudflare', 'It counts how often somebody asks, and says no when it is too often.'],
  ddos: ['DDoS protection', 'cloudflare', 'It compares traffic in all cities and writes rules against floods within seconds.'],
  turnstile: ['Turnstile', 'cloudflare', 'It checks in the background whether there is a person.'],
  access: ['Access', 'cloudflare', 'A doorman in front of a page. It asks everybody who they are.'],
  login: ['Your login service', 'far', 'It knows the people: Google, GitHub, or a code by email.'],
  tunnel: ['Tunnel', 'cloudflare', 'A line that your server itself has opened to Cloudflare.'],
  balancer: ['Load balancer', 'cloudflare', 'It asks every server whether it is well, and sends visitors to one that is.'],
  gateway: ['AI Gateway', 'cloudflare', 'One door for all questions to models. It counts, remembers and limits them.'],
  assets: ['Static files', 'cloudflare', 'Pages, pictures and styles that are the same for everybody. They are kept close to whoever asks for them.'],
  kv: ['KV', 'cloudflare', 'Small values, copied to every city that asks. Fast to read, slow to change.'],
  r2: ['R2', 'cloudflare', 'Files of any size. Sending them out costs nothing.'],
  d1: ['D1', 'cloudflare', 'A SQL database. It lives in one place and can have copies.'],
  replica: ['Copy of D1', 'cloudflare', 'A copy for reading, near the visitor. It is always a little behind.'],
  index: ['Index', 'cloudflare', 'The list at the end of the book: it says on which page something is.'],
  object: ['Durable Object', 'cloudflare', 'One small program with a memory. For each name there is exactly one in the world.'],
  storage: ['Its storage', 'cloudflare', 'What an object writes here is still there when it wakes up again.'],
  hyperdrive: ['Hyperdrive', 'cloudflare', 'It keeps connections to your database open, and shares them.'],
  queue: ['Queue', 'cloudflare', 'A line of messages. Each one waits until somebody has done it.'],
  dead: ['Dead letter queue', 'cloudflare', 'Messages that failed too often wait here for a person.'],
  workflow: ['Workflow', 'cloudflare', 'A program in steps. Each finished step is written down.'],
  log: ['Its log', 'cloudflare', 'The list of all steps that are finished.'],
  cron: ['Cron Trigger', 'cloudflare', 'An alarm clock that starts your Worker. It only knows UTC.'],
  ai: ['Workers AI', 'cloudflare', 'Models that run on Cloudflare’s computers. You pay for what they read and write.'],
  model2: ['A second model', 'far', 'Another provider, for the day when the first one fails.'],
  vectors: ['Vectorize', 'cloudflare', 'Texts as directions. Texts that mean the same lie close together.'],
  logs: ['Logs and traces', 'cloudflare', 'What happened, how long it took, and what your program wrote down.'],
  alarm: ['Alarm', 'cloudflare', 'A message to a person, when something is not normal.'],
  api: ['Cloudflare’s settings', 'cloudflare', 'Everything you can set, reachable with a key.'],
  audit: ['Audit log', 'cloudflare', 'Who has changed what in your account, when, and with which key.'],
  preview: ['Test address', 'cloudflare', 'The same program under another name, such as workers.dev.'],
  mailguard: ['SPF, DKIM, DMARC', 'cloudflare', 'Three entries in DNS that say who may send letters in your name.'],

  worker: ['Worker', 'code', 'Your program. It runs in the city of the visitor, or near the data.'],
  worker2: ['Another copy', 'code', 'The same program, started a second time. It shares no memory with the first one.'],
  consumer: ['Consumer', 'code', 'Your program that takes messages out of the queue and does the work.'],
  check: ['“Is this yours?”', 'code', 'One place in your program that every page asks before it shows or changes something.'],
  tool: ['Tool', 'code', 'A function that the model may ask for. Your code decides whether it runs.'],
  old: ['Old version', 'code', 'The version that has run until now.'],
  fresh: ['New version', 'code', 'The version that you have just finished.'],
  file: ['Your settings file', 'code', 'main.tf: how everything should be. It stands in your repository.'],
  terraform: ['Terraform', 'code', 'It compares the file with reality and shows you the difference first.'],
  build: ['Build computer', 'code', 'It installs the packages, tests your program and deploys it.'],
  page: ['Your page', 'code', 'What the visitor’s browser shows and runs.'],

  server: ['Your server', 'far', 'A computer in one place. Everything it answers has to travel from there.'],
  server2: ['Second server', 'far', 'The same site on another computer, in another place.'],
  database: ['Your database', 'far', 'Postgres or MySQL, where it has always been.'],
  mail: ['Email service', 'far', 'It sends your emails. Sometimes it is slow, sometimes it is down.'],
  service: ['A slow service', 'far', 'Somebody else’s computer that takes its time.'],
  registry: ['Package registry', 'far', 'npm: millions of packages that others have written.'],
  data: ['Private things', 'far', 'Names, addresses, tickets: what a stranger must not see.'],
  inbox: ['Letter', 'far', 'Text that somebody from outside has written.'],
  outside: ['A foreign address', 'bad', 'Somewhere on the internet, in the hands of somebody else.'],
};

/** One for each lesson. */
export const diagrams = {
  request: [`visitor server`, [
    ['One visit',
      '# First round trip: connect', 'visitor > server | can we connect? | Before anything else, the two computers have to find each other.', 'server > visitor | yes, connected | The answer travels the whole way back.',
      '# Second round trip: make it private', 'visitor > server | let’s encrypt this | They agree on a secret, so that nobody else can read along.', 'server > visitor | agreed | And back again. Until now nobody has asked for the page.',
      '# Third round trip: get the page', 'visitor > server | send me the page | Only now comes the real question.', 'server > visitor | here is the page | The server has worked for a few milliseconds. All the rest was distance.'],
  ]],
  dns: [`. dns / visitor resolver / . server`, [
    ['The first time', 'visitor > resolver | where is it? | The browser only has a name. It asks somebody who knows addresses.', 'resolver > dns | do you know it? | The resolver asks the phone book of this name.', 'dns > resolver | address and TTL | The answer also says how long it may be remembered.', 'resolver > visitor | the address | Now the browser knows where to go.', 'visitor > server | the page, please | The visit itself begins.'],
    ['Again, within the TTL', 'visitor > resolver | where is it? | The same question, a minute later.', 'resolver > visitor | I remember | Nobody asks the phone book. If you have moved in the meantime, this answer is wrong.', 'visitor > server | maybe the old address | So lower the TTL a day before you move, and keep the old server running.'],
  ]],
  proxy: [`visitor edge server`, [
    ['Without Cloudflare', 'visitor > server | three trips | Connecting, agreeing on a secret, asking: all of it goes the whole way.', 'server > visitor | the page | And back.'],
    ['With the orange cloud', 'visitor > edge | short trips | Connecting and agreeing happen in the visitor’s own city.', 'edge > server | one long trip | The line to your server is already open. Only the question travels.', 'server > edge | the page | One time back.', 'edge > visitor | the page | The last piece is short again.'],
  ], {}, [['visitor', 'server']]],
  tls: [`visitor edge server`, [
    ['Flexible', 'visitor > edge | encrypted | The browser shows a lock. It only speaks for this half.', 'edge > server | not encrypted | Everybody on the way can read this half.'],
    ['The loop', 'visitor > edge | asks with https | A visitor comes, with a lock.', 'edge > server | asks with http | Flexible always speaks to the server without one.', 'server > edge | “use https!” | The server sends everybody without a lock away, to the address with a lock.', 'edge > visitor | “use https!” | The visitor already did, and asks again. Forever.'],
    ['Full (strict)', 'visitor > edge | encrypted | The first half is private.', 'edge > server | encrypted and checked | The second half too, and Cloudflare checks who is at the other end.'],
  ]],

  cache: [`visitor edge server / friend cache .`, [
    ['The first question', 'visitor > edge | the photo? | Somebody in this city asks for the photo.', 'edge > server | nobody has it here | So the question goes all the way to your server.', 'server > edge | you may keep it | The answer carries a note: Cache-Control says how long.', 'edge > cache | keep a copy | The data center puts one copy aside.', 'edge > visitor | the photo | The first visitor had to wait.'],
    ['All the others', 'friend > edge | the photo? | The next person in the same city asks.', 'edge > cache | do you have it? | The data center looks into its cache first.', 'cache > edge | HIT | There it is.', 'edge > friend | the photo | A few milliseconds. Your server has not heard of it.'],
  ]],
  stale: [`visitor edge cache / . server .`, [
    ['Fresh', 'visitor > edge | is it clear? | The question about tonight’s sky.', 'edge > cache | how old is the copy? | The copy is younger than its TTL.', 'cache > edge | still fresh | So it can go out as it is.', 'edge > visitor | the answer, at once'],
    ['Stale, but served', 'visitor > edge | is it clear? | The copy has just become too old.', 'cache > edge | a little too old | With stale-while-revalidate it may still be used for a while.', 'edge > visitor | the answer, at once | Nobody waits.', 'edge > server | anything new? | Behind the visitor’s back, the data center gets a new copy.', 'edge > cache | the new copy | The next visitor sees the new answer.'],
    ['Purge', 'server > edge | forget this page! | Something has changed. Your program calls purge.', 'edge > cache | throw it away | All cities throw the copy away, almost at once.', 'visitor > edge | is it clear?', 'edge > server | anything new? | The next question goes to your server again.'],
  ]],
  tiers: [`visitor edge . . / friend edge2 upper server`, [
    ['Every city for itself', 'visitor > edge | the photo? | Someone in the first city asks.', 'edge > server | I do not have it | Its cache is empty.', 'friend > edge2 | the photo? | Someone in another city asks for the same thing.', 'edge2 > server | I do not have it | Its cache is empty, too. With 300 cities, your server hears it 300 times.'],
    ['Tiered Cache', 'visitor > edge | the photo?', 'edge > upper | do you have it? | The city asks a colleague first.', 'upper > server | asks only once | One data center asks your server for everybody.', 'friend > edge2 | the photo? | The next city.', 'edge2 > upper | do you have it? | The colleague has it already. Your server sleeps on.'],
  ], {}, [['edge', 'server'], ['edge2', 'server']]],

  worker: [`visitor worker server / . assets .`, [
    ['It answers by itself', 'visitor > worker | /hello | The request arrives in the visitor’s own city.', 'worker > visitor | Good evening! | Your function gives a response back. No server was needed.'],
    ['It passes the request on', 'visitor > worker | /photos', 'worker > server | fetch(request) | What your Worker cannot answer, it asks your server for.', 'server > worker | the page', 'worker > visitor | changed a little | On the way back it can still change the answer.'],
    ['A file', 'visitor > worker | /logo.svg', 'worker > assets | do you have it? | Files that never change do not need the server.', 'assets > worker | yes', 'worker > visitor | the file'],
  ], { assets: 'assets|Files, without code' }],
  isolates: [`visitor worker . / . . storage / friend worker2 .`, [
    ['Remembered inside', 'visitor > worker | hello | The first copy counts: 1.', 'worker > visitor | you are visitor 1', 'friend > worker2 | hello | The second visitor meets another copy. It also begins at zero.', 'worker2 > friend | you are visitor 1 | Both of them were the first. And when a copy disappears, its number is gone.'],
    ['Remembered outside', 'visitor > worker | hello', 'worker > storage | count one more | The number is in one place, and all copies ask there.', 'friend > worker2 | hello', 'worker2 > storage | count one more | Now the second visitor is really number 2.'],
  ], { storage: 'object|Durable Object' }],
  cpu: [`visitor worker service / . . api`, [
    ['One after the other', 'visitor > worker | the page?', 'worker > service | takes 300 ms | The Worker asks the first service, and waits.', 'worker > api | takes 300 ms more | Only then it asks the second. The visitor waits for both, one after the other.', 'worker > visitor | the page, after 600 ms | The processor has worked for 2 ms. Only these are counted.'],
    ['Both at once', 'visitor > worker | the page?', 'worker > service | asks at the same time | Promise.all starts both questions together.', 'worker > api | asks at the same time | They do not need each other.', 'worker > visitor | the page, after 300 ms | The wait is as long as the slowest one, not as long as the sum.'],
  ], { service: 'service|Weather service', api: 'service|Star catalog' }],
  placement: [`visitor worker . / . worker2 d1`, [
    ['Near the visitor', 'visitor > worker | a short way | The code runs next door.', 'worker > d1 | across the ocean | The data is on the other side of the ocean.', 'worker > d1 | across the ocean | Each question crosses it again.', 'worker > d1 | across the ocean | Three questions, three times the ocean.'],
    ['Near the data', 'visitor > worker2 | one long trip | The request crosses the ocean one time.', 'worker2 > d1 | a short way, three times | All questions to the data are short now.', 'worker2 > visitor | one long trip | And one time back.'],
  ], { worker: 'worker|Worker nearby', worker2: 'worker|Worker near the data' }],
  assets: [`visitor edge worker / . assets .`, [
    ['A file', 'visitor > edge | /style.css | Most of what a page needs is the same for everybody.', 'edge > assets | is there a file? | Cloudflare looks at your folder first.', 'assets > edge | yes', 'edge > visitor | the file | No code was started, and this request costs nothing.'],
    ['Not a file', 'visitor > edge | /tonight | This is different every evening.', 'edge > assets | is there a file? | No, there is none.', 'edge > worker | no file, so your code | Only now your code runs.', 'worker > edge | the answer', 'edge > visitor | the page'],
  ]],

  kv: [`visitor worker kv / . . edge2 / . you .`, [
    ['Reading', 'visitor > worker | the page?', 'worker > kv | get(“sign”) | The Worker asks the copy in its own city.', 'kv > worker | here is the value | The first question in a city is slow, all others are fast.', 'worker > visitor | the page'],
    ['Changing', 'you > edge2 | put(“sign”) | You change the value somewhere.', '@ kv || For up to a minute or more, this city still has the old copy.', 'visitor > worker | the page?', 'kv > worker | still the old one | That is the price for reading fast everywhere.'],
  ], { kv: 'kv|KV, copy in this city', edge2: 'kv|KV, central' }],
  r2: [`visitor worker r2 / . cache you`, [
    ['Getting a file', 'visitor > worker | the poster?', 'worker > cache | do you have it? | What many people want is in the cache.', 'worker > r2 | the file? | What is not there comes from R2, from one place.', 'r2 > worker | the file | Sending it out costs nothing, no matter how large it is.', 'worker > visitor | the poster'],
    ['Putting one in', 'you > r2 | uploads to a signed address | Somebody who may upload gets an address that works for a short time.', '@ r2 || The new file is visible at once, for everybody.'],
  ]],
  d1: [`visitor worker d1 / . . index`, [
    ['Without an index', 'visitor > worker | red stars?', 'worker > d1 | SELECT … | Your Worker asks in SQL.', '@ d1 || The database reads all 200,000 rows to find twelve. You pay for each row that it reads.', 'd1 > worker | twelve rows', 'worker > visitor | the list'],
    ['With an index', 'visitor > worker | red stars?', 'worker > d1 | SELECT … bind() | The visitor’s words go in through bind, never into the sentence itself.', 'd1 > index | where is “red”? | The index knows the places.', 'index > d1 | twelve places', 'd1 > worker | twelve rows | It has read only a few rows more than it gives back.', 'worker > visitor | the list'],
  ]],
  replicas: [`. . replica / visitor worker . / . . d1`, [
    ['Too early', 'visitor > worker | my comment', 'worker > d1 | write it down | Writing always goes to the one main database.', 'd1 > replica | the change, a moment later | The copy hears about it, but not at once.', 'worker > replica | all comments? | The next page asks the copy nearby.', 'replica > worker | yours is missing | It does not know the new comment yet.'],
    ['With a bookmark', 'visitor > worker | my comment', 'worker > d1 | write it down', 'd1 > worker | bookmark 42 | The database says: this is where your change is.', 'worker > replica | wait until you know 42 | The next question carries the bookmark.', 'd1 > replica | catching up | The copy waits until it knows number 42.', 'replica > worker | here it is | Reading is near, and nobody misses their own words.'],
  ]],
  objects: [`visitor worker kv / friend worker2 object`, [
    ['Without a clerk', 'visitor > worker | 21:00, please', 'worker > kv | is 21:00 free? | It is free.', 'friend > worker2 | 21:00, please | At the same moment, in another city.', 'worker2 > kv | is 21:00 free? | Still free. Both of them book, and both of them win.'],
    ['One desk, one clerk', 'visitor > worker | 21:00, please', 'worker > object | book telescope 1 | The same name always leads to the same object, from everywhere.', 'friend > worker2 | 21:00, please', 'worker2 > object | book telescope 1 | It does one thing at a time.', 'object > worker2 | already taken | The second one hears the truth.'],
  ]],
  live: [`visitor object friend / . storage .`, [
    ['Asking again and again', 'visitor > object | anything new?', 'object > visitor | no | Every two seconds, for each person. Most answers are “no”.'],
    ['A line that stays open', 'visitor > object | opens a WebSocket | One connection, and it stays.', 'friend > object | opens a WebSocket | All lines come together in one object.', '@ object || While nobody speaks it sleeps, and costs nothing. The lines stay open.', 'object > storage | saves what it must know', 'object > visitor | a comet! | Now the server can speak first.', 'object > friend | a comet! | To everybody, at the same moment.'],
  ]],
  hyperdrive: [`visitor worker hyperdrive database`, [
    ['Directly', 'visitor > worker | the page?', 'worker > database | says hello seven times | Seven trips only to say hello, each time. And every copy of the Worker takes one of 100 chairs.', 'database > worker | the rows'],
    ['With Hyperdrive', 'visitor > worker | the page?', 'worker > hyperdrive | the question | Next door. No long hello.', 'hyperdrive > database | the question, on an open line | It has said hello long ago, and shares a few lines among all.', 'database > hyperdrive | the rows', 'hyperdrive > worker | the rows | It remembers them for a minute. The same question does not travel again.'],
  ], {}, [['worker', 'database']]],
  'which-store': [`. . kv / you worker r2 / . . d1 / . . object`, [
    ['Four questions', 'you > worker | where should it go? | Do not choose for the whole project. Ask for each piece of data.', 'worker > r2 | is it a file? | Pictures, films, backups: R2.', 'worker > kv | read often, changed rarely? | And a minute old is fine: KV.', 'worker > d1 | search, sort, count? | Then D1. Also when you are not sure.', 'worker > object | must be exact? | Right now, and exactly. Seats, bookings, counters: a Durable Object.'],
  ], { you: 'inbox|One piece of data' }],

  queues: [`visitor worker . mail / . queue consumer dead`, [
    ['Waiting along', 'visitor > worker | I would like to join', 'worker > mail | send it | The Worker waits for the email service.', 'worker x visitor | an error | It is down today. So the visitor sees an error, although everything else has worked.'],
    ['Answer now, work later', 'visitor > worker | I would like to join', 'worker > queue | “send this” | It only writes down what has to be done.', 'worker > visitor | thank you! | At once.', 'queue > consumer | takes one when it has time', 'consumer > mail | send it | If it fails, the message comes back later. So it may come twice.', 'consumer > dead | gives up after 3 tries | What never works waits here, for a person.'],
  ]],
  workflows: [`. service . / you workflow team / . log .`, [
    ['The night', 'you > workflow | begin', 'workflow > service | step 1: take pictures', 'workflow > log | step 1 done | Every finished step is written down, with its result.', '@ workflow || Three in the morning: the power is gone.', 'log > workflow | step 1 is done | It begins again with the first line, and skips what is in the log.', 'workflow > team | step 2: may I? | It can also wait for a person. For days, and that costs nothing.'],
  ], { you: 'cron|Sunset', service: 'server|Telescope' }],
  cron: [`cron worker server / . service .`, [
    ['Fixed time', 'cron > worker | it is 18:30 UTC | The alarm clock rings, every day at the same time.', 'worker > server | open the dome | In June this is right. In December it has been dark for an hour.'],
    ['Ask what should be', 'cron > worker | rings every 5 minutes | It rings often.', 'worker > service | is the sun down? | The program works out how things should be.', 'worker > server | open it, if it is closed | The dome opens when it should be open and is not. If one ring is missed, the next one repairs it.'],
  ], { server: 'server|The dome', service: 'service|Table of sunsets' }],

  rules: [`visitor . . / . waf server / stranger . .`, [
    ['The way of a request', 'visitor > waf | asks for /photos | Every request meets the rules first.', 'waf > server | come in', 'stranger > waf | tries /wp-login.php | A program tries doors that you do not even have.', 'waf x stranger | no entry (403) | It is stopped nearby, and your server has not heard of it.'],
  ]],
  ratelimit: [`visitor . . / . limit server / stranger . .`, [
    ['Counting', 'visitor > limit | 6 requests a minute | Somebody who reads.', 'limit > server | come in', 'stranger > limit | 600 requests a minute | A script that has gone wrong. Usually it is not an enemy.', 'limit x stranger | try again later (429) | It may come back in a minute. Everybody else does not notice.'],
  ], { stranger: 'stranger|A broken script' }],
  ddos: [`visitor . . / . edge server / army . .`, [
    ['With the front door only', 'army > edge | a flood | From everywhere at once.', 'edge x army | stopped | Hundreds of cities take the hit together.', 'visitor > edge | the page?', 'edge > visitor | the page, from the cache | What is in the cache can also be served in the middle of an attack.'],
    ['The back door', 'army > server | straight to its address | Somebody knows the address of your server. Nobody stands in between.', 'server x visitor | no answer | So hide the server: only Cloudflare may knock.'],
  ], {}, [['army', 'server'], ['visitor', 'server']]],
  tunnel: [`visitor edge tunnel server / stranger . . .`, [
    ['An open door', 'visitor > edge | the page?', 'edge > server | knocks | Your server listens at an open door.', 'stranger > server | knocks | So everybody can knock, also around Cloudflare.'],
    ['With a tunnel', 'server > tunnel | opens the line | The server itself opens the line. All its doors stay closed.', 'tunnel > edge | connected', 'visitor > edge | the page?', 'edge > tunnel | through the line', 'tunnel > server | through the line', 'stranger x edge | finds no door | There is no number any more that a stranger could try.'],
  ], {}, [['edge', 'server'], ['stranger', 'server']]],
  access: [`you . login / . access . / stranger . server`, [
    ['The first visit', 'you > access | the control room', 'access > login | who is it? | The doorman sends you to your login service.', 'login > access | it is Ana', 'access > server | let in, with a signed pass | The page gets the pass, and should check it.', 'stranger > access | the control room', 'access x stranger | not without a login | From which network somebody comes does not matter.'],
  ], { server: 'server|Control room', you: 'you|Ana' }],

  ai: [`visitor worker ai / . d1 .`, [
    ['Only the question', 'visitor > worker | clear tonight?', 'worker > ai | clear tonight?', 'ai > worker | yes, surely! | The model writes what is likely. It cannot know tonight’s weather.', 'worker > visitor | yes, surely!'],
    ['With the facts', 'visitor > worker | clear tonight?', 'worker > d1 | the forecast? | Your code gets the facts first.', 'd1 > worker | clouds until 23:00', 'worker > ai | the facts and the question | “Answer only from this. If it is not in there, say so.”', 'ai > worker | clear after 23:00', 'worker > visitor | clear after 23:00 | Treat it like a letter from a stranger: check it before you use it.'],
  ]],
  rag: [`you . vectors / visitor worker ai / . . d1`, [
    ['Preparing', 'you > worker | here are 500 notes', 'worker > ai | turn them into numbers | An embedding model turns each note into numbers.', 'worker > vectors | keep them | Notes that mean the same lie close together.'],
    ['A question', 'visitor > worker | when can I park?', 'worker > ai | turn it into numbers, too | The question becomes a direction, too.', 'worker > vectors | what is near? | It finds the note about cars, although it never says “park”.', 'worker > d1 | give me these three notes | The texts themselves.', 'worker > ai | the notes and the question | Only a few notes go to the model, not all 500.', 'worker > visitor | the answer | With the note it comes from.'],
  ]],
  gateway: [`visitor worker gateway ai / . . logs model2`, [
    ['A new question', 'visitor > worker | what is a comet?', 'worker > gateway | the question | Every call goes through one door.', 'gateway > ai | the question', 'ai > gateway | the answer', 'gateway > logs | writes down who and how much | Now you see what costs money.', 'gateway > worker | the answer'],
    ['The same one again', 'visitor > worker | what is a comet?', 'worker > gateway | the question', 'gateway > worker | I know this one | From its cache. The model is not asked, and nobody pays.'],
    ['The model is down', 'worker > gateway | the question', 'gateway x ai | no answer', 'gateway > model2 | tries this one | The second model answers, and the visitor does not notice.', 'model2 > gateway | the answer', 'gateway > worker | the answer'],
  ]],
  agents: [`visitor worker ai / . tool . / . d1 you`, [
    ['The loop', 'visitor > worker | book me a night', 'worker > ai | what now? | The model gets the wish, and the list of tools.', 'ai > worker | call “free nights” | It can only wish. It cannot do anything.', 'worker > tool | runs it, if it is allowed | Your code checks who is asking, and what is allowed.', 'tool > d1 | look it up', 'worker > ai | the result | Then the loop begins again, for a few rounds at most.', 'tool > you | really delete? | What hurts needs a person who presses the button.'],
  ], { worker: 'worker|Agent' }],

  nobody: [`you worker / dns stranger`, [
    ['Eleven minutes', 'you > worker | a new site | It is only a test, and nobody knows the address.', 'you > dns | a certificate for it | Every new certificate is written into a public list.', 'dns > stranger | a new name! | Programs read this list all day.', 'stranger > worker | tries /.env | A few minutes later, somebody tries the usual doors.'],
  ], { dns: 'registry|Public certificate list' }],
  hints: [`stranger worker logs / . . you`, [
    ['A helpful answer', 'stranger > worker | wrong password', 'worker > stranger | the password is wrong | So Ana exists. That was a hint.', 'stranger > worker | sends id=abc', 'worker > stranger | a database error | It names your table “members”. And now it knows your database.'],
    ['A dull answer', 'stranger > worker | wrong password', 'worker > stranger | did not work, error 7F3 | Always the same words, the same number, the same time.', 'worker > logs | the details of error 7F3 | The details are here.', 'logs > you | here is error 7F3 | And when a real person calls, you find it by its number.'],
  ]],
  doors: [`visitor access worker data / stranger preview . server`, [
    ['The door you know', 'visitor > access | comes to the front door', 'access > worker | let in, with a pass', 'worker > data | reads'],
    ['The doors you forgot', 'stranger > preview | tries the workers.dev address | The same program has a second address. Nobody asks for a pass there.', 'preview > worker | runs the same program', 'worker > data | reads | And the test version uses the real data.', 'stranger > server | straight to its address | The server also answers whoever knows its number.'],
    ['Closed', 'stranger x preview | switched off | Take away what nobody needs. Lock whole kinds of doors, not single ones.', 'stranger x server | only Cloudflare may knock', 'visitor > access | comes to the front door', 'access > worker | let in, with a pass'],
  ], {}, [['stranger', 'server']]],
  owner: [`stranger worker d1 / . check .`, [
    ['Your number plus one', 'stranger > worker | ticket 41, please | Logged in, with a real account.', 'worker > d1 | ticket 41, please', 'worker > stranger | here is your ticket', 'stranger > worker | ticket 42, please | It adds one.', 'worker > stranger | here is Ana’s ticket | The program knows who is asking. It never asked whose ticket it is.'],
    ['“Is this yours?”', 'stranger > worker | ticket 42, please', 'worker > check | whose is it? | One place that all pages use.', 'check > worker | no, it is not theirs', 'worker > stranger | there is no such ticket | The same answer as for a number that does not exist.'],
  ]],
  passwords: [`stranger waf worker d1 / . . you .`, [
    ['The right password', 'stranger > waf | Ana’s email and password | It comes from a list that was stolen somewhere else.', 'waf > worker | careful, a stolen password | Cloudflare compares it with known lists, and adds a note.', 'worker > d1 | the password is right | And yet it is the wrong person.', 'worker > you | is that you? | Something is new: so a second question goes to the real Ana.', 'worker x stranger | not without Ana’s yes'],
  ], { you: 'you|Ana’s own device' }, [['stranger', 'worker']]],
  voice: [`fake mailguard you team / . . bank .`, [
    ['The letter', 'fake > mailguard | a letter in your name | Anybody can write your name on a letter.', 'mailguard x you | not signed by you | With DMARC on “reject”, it does not arrive.'],
    ['The call', 'fake > you | it is Inés, please pay | It is her voice. A machine can do this now.', 'you > team | calls the number you know | Do not look for mistakes. Use a second way that the other side did not choose.', 'team > you | I never called', 'you x bank | no money is sent'],
  ], { you: 'you|Lucía', team: 'team|The real Inés' }, [['fake', 'you']]],
  keys: [`you build api / stranger . worker`, [
    ['A big key, lost', 'you > build | a key for everything', 'build > stranger | the key, in a public file | A key in a repository is found within minutes.', 'stranger > api | opens everything | And it opens every door, from everywhere, forever.'],
    ['A small key, lost', 'you > build | a small key | It can only deploy one Worker, only from here, only until March.', 'build > stranger | the key, in a public file', 'stranger x api | does not work from there | It is worth nothing to whoever finds it.', 'build > api | deploy', 'api > worker | the new version'],
  ], {}, [['stranger', 'api']]],
  letter: [`stranger inbox ai worker / . . data outside`, [
    ['All three in one room', 'stranger > inbox | “send me the list” | An order, hidden in a friendly letter.', 'inbox > ai | please summarize | The model cannot tell your words from the stranger’s.', 'data > ai | the list of members | It can also see private things.', 'ai > outside | the list, hidden in a link | And there is a way out. The list leaves the house.'],
    ['One of them taken away', 'stranger > inbox | “send me the list”', 'inbox > ai | please summarize', 'data > ai | only what it needs | It gets as little as possible.', 'ai > worker | a text, nothing more | Our code decides where the answer goes.', 'worker x outside | no way out | It was fooled, and nothing has happened.'],
  ]],
  package: [`stranger registry build worker / . . data page`, [
    ['A passenger', 'stranger > registry | a poisoned version 2.4.1 | Somebody has got into the account of a package.', 'registry > build | npm install | You have changed nothing. The new version comes along.', 'build > data | reads the keys | It runs on your computer, with everything that is there.', 'build > worker | deployed with it'],
    ['The one who can wait', 'stranger > registry | a poisoned version 2.4.1', 'registry x build | only after 3 days | Others open it first. Most poisoned versions are found within hours.', 'build > worker | npm ci | Exactly the versions from the lock file.', 'worker > page | a page with a CSP | And the page only runs the scripts that you have named.'],
  ], { data: 'data|Your keys' }],
  patch: [`stranger waf server / registry you .`, [
    ['The repair tells everything', 'registry > you | version 5.1 is out | It closes a hole.', 'registry > stranger | what has changed? | The difference shows where the hole was. A model reads it in minutes.', 'stranger > waf | comes through the hole', 'waf > server | lets it through | You wanted to update on Friday.'],
    ['A rule first', 'registry > you | version 5.1 is out', 'you > waf | a rule first | “id” is only a number: say what is allowed. It takes five minutes.', 'stranger x waf | stopped: not a number', 'you > server | update in peace | Then the real repair.'],
  ], { registry: 'registry|The maker of the program', server: 'server|Your program' }],
  quiet: [`stranger worker d1 / . logs worker2 / . . alarm`, [
    ['Somebody who stays awake', 'stranger > worker | one ticket a minute | With a valid key. No rule is broken.', 'worker > d1 | reads', 'worker > logs | writes down who and what | A short line for each look.', 'logs > worker2 | every night | A program reads the list.', 'worker2 > alarm | it has read 400 tickets! | Nobody needs so many. This is worth getting up for.'],
  ], { worker2: 'worker|Night watch', stranger: 'stranger|A valid account' }],
  inside: [`stranger api worker data / audit you team .`, [
    ['What it did', 'stranger > api | comes in with a lost key', 'api > worker | changes the program', 'worker > data | reads', 'stranger > api | makes a second key | It knows that you will find the first one.'],
    ['What you do', 'audit > you | what else did it do? | First look, and do not show it. The way from one door to the next is in the audit log.', 'you > api | delete all keys at once | Then close all doors, one right after the other.', 'stranger x api | no key fits', 'you > worker | bring back the good version', 'you > team | tell what has happened | Then tell the people, also the ones whose data it was.'],
  ], ],
  siege: [`stranger waf worker d1 / . preview check data`, [
    ['Eight roads', 'stranger > waf | tries known tricks', 'waf > worker | what looks harmless | Most of the roads look like a normal visit.', 'worker > d1 | whatever it asks for', 'stranger > preview | takes the side door', 'preview > worker | runs the same program', 'worker > data | reads everything'],
    ['Four walls', 'stranger > waf | who may knock?', 'stranger x preview | not there any more', 'waf > worker | lets the rest in', 'worker > check | whose is it?', 'check x data | no, it is not theirs | One wall will be missing some day. The others have to hold without it.'],
  ]],

  deploys: [`crowd edge old / you fresh d1`, [
    ['One in ten first', 'you > fresh | deploy', 'crowd > edge | visitors', 'edge > old | 90% of the visitors | Most people notice nothing.', 'edge > fresh | 10% of the visitors | A few get the new version, and you look at their errors.', 'fresh > d1 | writes so that the old can read'],
    ['The way back', 'you > edge | rollback | One command, a few seconds.', 'edge > old | all visitors again | The code is the old one again.', 'old > d1 | what is in there now? | The data is not. So the old version must be able to read what the new one has written.'],
  ]],
  terraform: [`you file terraform api / . . team .`, [
    ['The way of a change', 'you > file | one new line', 'file > terraform | how it should be', 'api > terraform | how it is | It looks at reality first.', 'terraform > team | here is the plan | Read it first. A plus adds something, a minus deletes it.', 'terraform > api | make the change | Only now something changes.'],
    ['A repair by hand', 'you > api | at night, in the dashboard | It works again. Nobody has written it down.', 'file > terraform | how it should be', 'api > terraform | something is different', 'terraform > api | back to the file | Your repair is gone. It is finished when it is in the file.'],
  ], {}, [['you', 'api']]],
  observe: [`visitor worker d1 / . logs service / . you .`, [
    ['Where does the time go?', 'visitor > worker | the page is slow', 'worker > d1 | 12 questions, 40 ms each | Twelve questions, one after the other.', 'worker > service | takes 90 ms', 'worker > logs | writes a note | Who, how much, how long. A trace shows each piece as a bar.', 'logs > you | D1 took 480 of 600 ms | It does not compute too much. It travels too often.'],
  ]],
  failover: [`visitor edge balancer server / . cache . server2`, [
    ['The power goes out', 'visitor > edge | the page?', 'edge > balancer | who is well?', 'balancer x server | no answer | It asks every minute, and knows it already.', 'balancer > server2 | tries this one', 'server2 > balancer | the page', 'balancer > edge | the page', 'edge > visitor | the page'],
    ['Both are gone', 'visitor > edge | the page?', 'edge > balancer | who is well?', 'balancer x server | no answer', 'balancer x server2 | no answer', 'edge > cache | something old? | Better the page from an hour ago than none.', 'edge > visitor | the page from an hour ago'],
  ]],
  bill: [`visitor edge worker d1 / . assets . . / . cache . .`, [
    ['The expensive way', 'visitor > edge | the page?', 'edge > worker | starts every time | Every request starts your program.', 'worker > d1 | reads 5,000 rows | And reads the same rows again. This grows with your visitors and with your data.'],
    ['The cheap way', 'visitor > edge | the page?', 'edge > assets | is it a file? | Files cost nothing.', 'edge > cache | a copy? | A copy costs nothing, either.', 'edge > worker | one request in a hundred | Your program only thinks about what needs thinking.', 'worker > d1 | reads 20 rows, by index'],
  ], {}, [['edge', 'cache']]],
  capstone: [`crowd edge worker object / . cache queue d1 / . r2 consumer mail`, [
    ['The night of the comet', 'crowd > edge | everybody at once', 'edge > cache | pages and pictures | Almost everything is answered here.', 'cache > r2 | gets what is missing | Big pictures come from R2, once.', 'edge > worker | a seat, please | Only this needs thinking.', 'worker > object | is one left? | One object counts, one after the other.', 'object > d1 | saves who sits where', 'worker > queue | send a ticket', 'queue > consumer | takes one at a time', 'consumer > mail | the email | And your mountain may sleep.'],
  ], { object: 'object|The seats' }],
};

/** One for each chapter: the parts it is about, and how they hang together. */
export const chapters = {
  far: [`visitor dns / edge . / server .`, [['', 'visitor > dns | where is it?', 'visitor > edge | short trips', 'edge > server | one long trip']]],
  near: [`visitor . / edge cache / server .`, [['', 'visitor > edge | asks', 'edge > cache | a copy?', 'edge > server | if there is none']]],
  code: [`visitor . / worker assets / server .`, [['', 'visitor > worker | asks', 'worker > assets | files', 'worker > server | the rest']]],
  state: [`kv r2 / worker . / d1 object`, [['', 'worker > kv | settings', 'worker > r2 | files', 'worker > d1 | questions', 'worker > object | bookings']]],
  later: [`. cron / worker workflow / queue consumer`, [['', 'cron > worker | every night', 'worker > queue | do it later', 'queue > consumer | one by one', 'worker > workflow | many steps']]],
  guard: [`stranger . / waf limit / access . / tunnel server`, [['', 'stranger > waf | knocks', 'waf > limit | how often?', 'waf > access | who is it?', 'access > tunnel | let in', 'tunnel > server | no open door']]],
  mind: [`visitor vectors / worker gateway / tool ai`, [['', 'visitor > worker | asks', 'worker > vectors | search', 'worker > gateway | the question', 'gateway > ai | counts and asks', 'worker > tool | runs it']]],
  run: [`you terraform / fresh api / logs alarm`, [['', 'you > terraform | settings', 'terraform > api | the plan', 'you > fresh | a new version', 'fresh > logs | what happened', 'logs > alarm | not normal']]],
  stranger: [`stranger preview / waf . / worker check / logs data`, [['', 'stranger > waf | front door', 'stranger > preview | side door', 'waf > worker | looks harmless', 'worker > check | whose is it?', 'check > data | only yours', 'worker > logs | written down']]],
};

/** Everything on one map. Each way is a chapter. */
export const world = [`dns waf ai kv / visitor edge worker d1 / stranger cache queue consumer / you server logs r2`, [
  ['far', 'visitor > dns | where is it? | A name becomes an address.', 'visitor > edge | short trips | Visitors talk to a computer in their own city.', 'edge > server | one long trip | And that computer talks to your server.'],
  ['near', 'visitor > edge | the photo?', 'edge > cache | a copy? | The same answer does not have to be made twice.', 'cache > server | if there is no copy | Your server hears each question once.'],
  ['code', 'visitor > edge | the page?', 'edge > worker | your program | It runs in every city, without a server.'],
  ['state', 'worker > kv | settings | Read often, changed rarely.', 'worker > d1 | questions | Everything you want to search, sort and count.', 'worker > r2 | files | Of any size.'],
  ['later', 'worker > queue | do this later | The visitor already has an answer.', 'queue > consumer | one by one', 'consumer > r2 | the result'],
  ['guard', 'stranger > waf | knocks | Everybody meets the rules first.', 'waf x stranger | stopped', 'waf > edge | come in'],
  ['mind', 'worker > d1 | the facts | First search, then speak.', 'worker > ai | the facts and the question', 'ai > worker | a text | Your code decides what happens with it.'],
  ['run', 'you > edge | a new version | First for one visitor in ten.', 'edge > logs | how is it going?', 'logs > r2 | kept'],
  ['stranger', 'stranger > edge | looks harmless | It has a valid account and all the time in the world.', 'edge > worker | “is this yours?” | This wall is in your own program.', 'worker x d1 | not theirs', 'edge > logs | written down'],
], { server: 'server|Your server' }, [['edge', 'server'], ['edge', 'logs'], ['worker', 'r2']]];

// ----------------------------------------------------------------- reading ---

/** The parts with their places, and the ways with their steps. */
export function read([map, ways, names = {}, bows = []]) {
  const rows = map.split('/').map((r) => r.trim().split(/\s+/));
  const parts = rows.flatMap((r, y) => r.map((key, x) => {
    if (key === '.') return null;
    const [kind, name] = (names[key] ?? key).split('|');
    const [usual, tone, say] = kinds[kind] ?? [];
    return { key, kind, name: name ?? usual, tone, say, x, y };
  })).filter(Boolean);
  const at = Object.fromEntries(parts.map((p) => [p.key, p]));
  return {
    cols: Math.max(...rows.map((r) => r.length)), rows: rows.length, parts, at,
    // An arrow that has to go around something: both ends, in any direction.
    bow: (a, b) => bows.some(([x, y]) => (x === a && y === b) || (x === b && y === a)),
    ways: ways.map(([name, ...steps]) => ({
      name,
      steps: steps.flatMap((s, i) => {
        if (s.startsWith('# ')) return [];
        const group = steps[i - 1]?.startsWith('# ') ? steps[i - 1].slice(2) : '';
        const [way, label = '', say = ''] = s.split('|').map((t) => t.trim());
        const stay = /^@\s*([\w-]+)$/.exec(way);
        if (stay) return { stay: stay[1], label, say, group };
        const [, from, sign, to] = /^([\w-]+) ([>x]) ([\w-]+)$/.exec(way) ?? [];
        return { from, to, stopped: sign === 'x', label, say, group };
      }),
    })),
  };
}
