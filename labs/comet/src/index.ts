import { isPerson } from './door.ts';
import { MOST, SEATS, type Wish } from './evening.ts';
import { deliver, type Letter } from './mail.ts';
import { list, member } from './office.ts';
import { sky } from './sky.ts';

export { Evening } from './evening.ts';

// An object lives where it was first asked for, and it stays there. If that was a robot in Warsaw,
// everybody goes to Warsaw. So we say where most of our visitors are. For South America, Cloudflare
// takes the closest place that has such objects, which is in the east of North America.
const tonight = (env: Env) => env.EVENING.getByName('comet', { locationHint: 'sam' });

const say = (text: string, status: number, more = {}) => Response.json({ say: text, ...more }, { status });

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    const evening = tonight(env);
    try {
      switch (`${request.method} ${url.pathname}`) {
        case 'GET /api/evening':
          return Response.json({ left: await evening.left(), of: SEATS, most: MOST, sitekey: env.TURNSTILE_SITEKEY });

        case 'GET /api/live':
          if (request.headers.get('upgrade') !== 'websocket') return say('This is a line for WebSockets.', 426);
          return evening.fetch(request);

        case 'POST /api/book':
          return await book(request, env, evening);

        case 'POST /api/give-back': {
          const { code } = await body(request);
          const gone = typeof code === 'string' && (await evening.giveBack(code));
          return gone ? say('Thank you. Somebody else will be happy.', 200) : say('We do not know this code.', 404);
        }

        case 'GET /sky.svg':
          return await picture(url, ctx);

        case 'GET /office': {
          const who = await member(request, env);
          if (!who) break; // Nobody has to know that there is something here.
          console.log({ what: 'somebody looks at the list', who });
          return new Response(list(await evening.guests()), {
            // public/_headers is for files. What a program answers has to bring its own.
            headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'self'", 'x-content-type-options': 'nosniff' },
          });
        }
      }
      return say('There is nothing here.', 404);
    } catch (e) {
      // Everything about it goes into the log. The visitor gets a sentence, and no manual.
      console.error({ what: 'an error', path: url.pathname, why: e instanceof Error ? e.stack : String(e) });
      return say('Something went wrong on our side. Try again: nothing is ever booked twice.', 500);
    }
  },

  async queue(batch, env): Promise<void> {
    await deliver(batch, env, tonight(env));
  },
} satisfies ExportedHandler<Env, Letter>;

async function book(request: Request, env: Env, evening: DurableObjectStub<import('./evening.ts').Evening>): Promise<Response> {
  // The cheap questions first. Each of them keeps work away from the next one.
  const ip = request.headers.get('cf-connecting-ip') ?? 'nobody';
  if (!(await env.KNOCK.limit({ key: ip })).success) return say('That was very fast. Please wait a minute.', 429);

  const form = await body(request);
  const wish = read(form);
  if (typeof wish === 'string') return say(wish, 400);

  const ticket = (await evening.ticket(wish.id)) ?? ((await isPerson(form.token, ip, env)) ? await evening.book(wish) : undefined);
  if (ticket === undefined) return say('We could not see if you are a person. Please try again.', 403);
  if (ticket === null) {
    const left = await evening.left();
    return say(left ? `There ${left === 1 ? 'is only one seat' : `are only ${left} seats`} left.` : 'Sold out.', 409, { left });
  }
  console.log({ what: 'booked', seats: ticket.seats }); // How many, and not who.
  return Response.json({ say: 'See you tonight. Bring a warm coat.', code: ticket.code, seats: ticket.seats });
}

/** The body of a request, or nothing. Whoever sends more than a form is not booking a seat. */
async function body(request: Request): Promise<Record<string, unknown>> {
  if (Number(request.headers.get('content-length') ?? 0) > 5000) return {};
  const form: unknown = await request.json().catch(() => null);
  return form && typeof form === 'object' ? { ...form } : {};
}

/** A wish that makes sense, or a sentence that says what is missing. */
function read({ id, name, email, seats }: Record<string, unknown>): Wish | string {
  if (typeof id !== 'string' || !/^[\w-]{16,64}$/.test(id)) return 'The page is too old. Please load it again.';
  if (typeof name !== 'string' || !name.trim() || name.length > 80) return 'What is your name?';
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return 'This does not look like an email address.';
  if (typeof seats !== 'number' || !Number.isInteger(seats) || seats < 1 || seats > MOST) return `One booking is for 1 to ${MOST} people.`;
  return { id, name: name.trim(), email, seats };
}

/** A new picture every minute. Each city draws it once in ten seconds, however many people look. */
async function picture(url: URL, ctx: ExecutionContext): Promise<Response> {
  const key = new Request(new URL('/sky.svg', url));
  const had = await caches.default.match(key);
  if (had) return had;
  const made = new Response(sky(Math.floor(Date.now() / 60_000)), { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=10' } });
  ctx.waitUntil(caches.default.put(key, made.clone()));
  return made;
}
