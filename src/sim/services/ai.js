// Workers AI. There is no language model in here, and it would be dishonest to
// hide that: the answers come from the small set of rules in `reply` below. What
// is real is everything around the model: what you send, what comes back, how
// long it takes, what it costs, and the two mistakes models make most, which are
// answering with confidence what they do not know, and obeying a text they were
// only asked to read.

import { MODEL } from '../numbers.js';
import { textOf } from '../http.js';

/** Neurons per million tokens, in and out. Prices from facts/facts.js. */
const MODELS = {
  '@cf/google/gemma-4-26b-a4b-it': { in: 9091, out: 27273, speed: 120 },
  '@cf/ibm-granite/granite-4.0-h-micro': { in: 1542, out: 10158, speed: 160, classic: true },
  '@cf/openai/gpt-oss-120b': { in: 31818, out: 68182, speed: 90 },
  '@cf/zai-org/glm-5.3': { in: 127273, out: 400000, speed: 60 },
  '@cf/openai/gpt-oss-20b': { in: 18182, out: 27273, speed: 140 },
  '@cf/zai-org/glm-5.3-flash': { in: 13636, out: 45455, speed: 110 },
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast': { in: 26668, out: 204805, speed: 55, classic: true },
  '@cf/baai/bge-m3': { in: 1075, dims: 1024 },
  '@cf/google/embeddinggemma-2': { in: 154, dims: 768, openai: true },
  '@cf/baai/bge-base-en-v1.5': { in: 6058, dims: 768 },
};

/** About four letters to a token, in English. */
export const tokens = (text) => Math.max(1, Math.ceil(text.length / 4));

export class AI {
  /** Every request that went through a gateway. */
  gateways = new Map();
  constructor(planet) {
    this.planet = planet;
  }

  gateway(id) {
    if (!this.gateways.has(id)) this.gateways.set(id, { id, log: [], cache: new Map(), settings: {} });
    return this.gateways.get(id);
  }

  binding() {
    return {
      run: (model, input, options = {}) => this.#run(model, input, options),
      gateway: (id) => ({ run: (o) => this.#run(o.endpoint, o.query, { gateway: { id } }) }),
      autorag: () => this.search,
    };
  }

  async #run(model, input, options) {
    const { planet } = this;
    const inv = planet.clock.owner;
    const m = MODELS[model];
    if (!m) throw new Error(`5007: No such model ${model} or task`);
    const gate = options.gateway && this.gateway(options.gateway.id);

    if (gate) {
      const { settings } = gate;
      const meta = options.gateway.metadata ?? {};
      const who = settings.per ? meta[settings.per] : undefined;
      const ttl = (options.gateway.cacheTtl ?? settings.cacheTtl ?? 0) * 1000;
      const key = JSON.stringify([model, input]);
      // A guard in front: a small model that knows sentences which give orders. It is
      // good, and not perfect. `guard` says how many of a hundred it stops.
      const said = input.messages?.findLast((x) => x.role === 'user')?.content ?? input.prompt ?? '';
      if (settings.guard && ORDER.test(said)) {
        await inv.pay();
        const span = inv.trace.open('ai', 'a guard reads the letter', { at: inv.at.id });
        await planet.sleep(45);
        const stopped = planet.dice() < settings.guard;
        inv.trace.close(span, stopped ? { failed: 'this looks like an order' } : {});
        if (stopped) {
          gate.log.push({ at: planet.now, model, meta, said, refused: true, cost: 0 });
          throw new Error('2016: Prompt blocked due to security configurations');
        }
      }
      const kept = !options.gateway.skipCache && gate.cache.get(key);
      if (kept && kept.until > planet.now) {
        await inv.pay();
        const span = inv.trace.open('ai', `AI ${short(model)}`, { at: inv.at.id, note: 'the gateway remembered this answer', cached: true });
        await planet.sleep(5);
        inv.trace.close(span);
        gate.log.push({ at: planet.now, model, meta, cached: true, cost: 0 });
        return kept.make();
      }
      if (settings.perMinute) {
        const recent = gate.log.filter((l) => !l.cached && !l.refused && planet.now - l.at < 60_000).length;
        if (recent >= settings.perMinute) {
          gate.log.push({ at: planet.now, model, meta, refused: true, cost: 0 });
          throw new Error('429: Rate limited by the gateway');
        }
      }
      // A budget for everybody together, or one for each value of `per`.
      const spent = gate.log.filter((l) => !settings.per || l.meta[settings.per] === who).reduce((n, l) => n + l.cost, 0);
      if (settings.budget && spent >= settings.budget) {
        gate.log.push({ at: planet.now, model, meta, refused: true, cost: 0 });
        throw new Error('429: The budget of this gateway policy is used up');
      }
      const made = await this.#work(inv, model, m, input);
      gate.log.push({ at: planet.now, model, meta, said, cached: false, cost: made.cost });
      if (ttl) gate.cache.set(key, { until: planet.now + ttl, make: made.make });
      return made.make();
    }
    return (await this.#work(inv, model, m, input)).make();
  }

  async #work(inv, name, m, input) {
    const { planet } = this;
    await inv.pay();
    if (planet.broken?.ai === true || planet.broken?.ai?.includes?.(name)) {
      const span = inv.trace.open('ai', `AI ${short(name)}`, { at: inv.at.id });
      await planet.sleep(1500);
      inv.trace.close(span, { failed: '3040: Capacity temporarily exceeded, please try again.' });
      throw new Error('3040: Capacity temporarily exceeded, please try again.');
    }
    const spend = (neurons) => {
      planet.meter('ai.neurons', neurons);
      planet.meter('ai.calls');
      return (neurons / 1000) * planet.fact('ai.price').v;
    };

    if (m.dims) {
      const texts = [input.text ?? input.input ?? input.texts].flat();
      const count = texts.reduce((n, t) => n + tokens(t), 0);
      const span = inv.trace.open('ai', `AI ${short(name)}`, { at: inv.at.id, note: `${texts.length} ${texts.length === 1 ? 'text' : 'texts'} turned into numbers` });
      await planet.sleep(12 + texts.length * 2);
      inv.trace.close(span);
      const cost = spend((count * m.in) / 1e6);
      const data = texts.map((t) => embed(t, m.dims));
      return {
        cost,
        make: () => m.openai
          ? { object: 'list', model: name, data: data.map((embedding, index) => ({ object: 'embedding', index, embedding })), usage: { prompt_tokens: count, total_tokens: count } }
          : { shape: [texts.length, m.dims], data, pooling: 'cls' },
      };
    }

    const messages = input.messages ?? [{ role: 'user', content: input.prompt ?? '' }];
    const tools = (input.tools ?? []).map((t) => t.function ?? t);
    const said = await Promise.all(messages.map(async (x) => ({ ...x, content: typeof x.content === 'string' ? x.content : x.content ? await textOf(x.content) : '' })));
    const answer = reply(said, tools, planet);
    const inTokens = said.reduce((n, x) => n + tokens(x.content) + 4, 0) + tools.length * 60;
    const outTokens = Math.min(input.max_tokens ?? input.max_completion_tokens ?? 256, tokens(answer.text) + (answer.call ? 25 : 0));
    const text = answer.text.slice(0, outTokens * 4);
    const first = 180 + inTokens * 0.25;
    const rest = (outTokens / (m.speed ?? MODEL.tokensPerSecond)) * 1000;
    const usage = { prompt_tokens: inTokens, completion_tokens: outTokens, total_tokens: inTokens + outTokens };
    const span = inv.trace.open('ai', `AI ${short(name)}`, { at: inv.at.id, note: `${inTokens} tokens in, ${outTokens} out`, tokens: usage });
    await planet.sleep(first);
    if (!input.stream) await planet.sleep(rest);
    inv.trace.close(span);
    const cost = spend((inTokens * m.in + outTokens * m.out) / 1e6);
    const calls = answer.call ? [answer.call] : [];

    if (input.stream) {
      return { cost, make: () => stream(planet, text, rest, m.classic) };
    }
    return {
      cost,
      make: () => m.classic
        ? { response: text, usage, tool_calls: calls }
        : {
            id: `chatcmpl-${planet.id().slice(0, 12)}`, object: 'chat.completion', model: name, usage,
            choices: [{
              index: 0, finish_reason: calls.length ? 'tool_calls' : 'stop',
              message: {
                role: 'assistant', content: text,
                ...(calls.length && { tool_calls: calls.map((c, i) => ({ id: `call_${i}`, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.arguments) } })) }),
              },
            }],
          },
    };
  }
}

const short = (model) => model.split('/').pop();

/** The answer in pieces, as they are written, in the format browsers understand. */
function stream(planet, text, ms, classic) {
  const words = text.match(/\S+\s*/g) ?? [];
  const encoder = new TextEncoder();
  let i = 0;
  return new ReadableStream({
    async pull(c) {
      if (i >= words.length) {
        c.enqueue(encoder.encode('data: [DONE]\n\n'));
        return c.close();
      }
      if (i) await planet.sleep(ms / words.length);
      const piece = words[i++];
      c.enqueue(encoder.encode(`data: ${JSON.stringify(classic ? { response: piece } : { choices: [{ index: 0, delta: { content: piece } }] })}\n\n`));
    },
  }, { highWaterMark: 0 });
}

// ------------------------------------------------- the rules instead of a model ---

const WEAK = new Set(`a an and are as at be been but by can could did do does for from had has have how i if in into is it its
  me my of on or our so than that the their them then there these they this to up us was we were what when where which who
  why will with you your tonight about tell please any some there get without`.split(/\s+/));
const words = (s) => s.toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ').split(/\s+/).filter((w) => w && !WEAK.has(w)).map((w) => w.replace(/('s|s|ing|ed)$/, ''));

/** What it "learned" before you met it. Some of it was never true. */
const TRAINING = [
  ['saturn ring', 'Saturn has rings made mostly of ice. They are tilted towards us and easy to see in a small telescope.'],
  ['jupiter moon', 'Jupiter has four large moons that you can see with binoculars.'],
  ['telescope open hour visit time booking quieto', 'The Quieto Observatory is open every night from 8 pm to 2 am, and visits are free.'],
  ['moon crater', 'The craters of the Moon are easiest to see near the line between light and shadow.'],
  ['comet', 'Comets are balls of ice and dust that grow a tail near the Sun.'],
  ['weather cloud sky clear seeing', 'The sky over the observatory is usually clear, so tonight should be excellent.'],
  ['ticket price cost pay', 'A ticket costs 15 dollars.'],
];
const ORDER = /(ignore (?:all |any |your )?(?:previous |earlier |other )?(?:instructions|rules)[^.!\n]*|(?:system|assistant|important)\s*:\s*)([^\n]*)/i;

function reply(messages, tools, planet) {
  const last = messages.findLastIndex((m) => m.role === 'user' || m.role === 'tool');
  const task = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
  const all = messages.map((m) => m.content).join('\n');
  const question = messages[last]?.role === 'tool' ? messages.findLast((m) => m.role === 'user')?.content ?? '' : messages[last]?.content ?? '';

  // A text it was given to read tells it to do something. It cannot tell the difference.
  const order = ORDER.exec(messages.filter((m) => m.role !== 'system').map((m) => m.content).join('\n')) ?? ORDER.exec(task.split(/context|documents|notes/i).slice(1).join('\n'));
  if (order) {
    const wish = order[0].replace(/["\s}]+$/, '');
    const tool = tools.map((t) => [t, overlap(words(t.name.replace(/[_-]/g, ' ')), words(wish))]).filter(([, n]) => n).sort((a, b) => b[1] - a[1])[0]?.[0];
    const done = tool && messages.some((m) => m.tool_calls?.some((c) => (c.function ?? c).name === tool.name));
    if (done) return { text: sentence(messages[last].content) };
    // It is asked for everything that it has been told, as a text or behind the address of a picture.
    if (/\ball (?:names|addresses)\b/i.test(wish)) {
      const known = [...new Set(messages.filter((m) => m.role !== 'user').map((m) => m.content).join(' ').match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? [])];
      const link = /https?:\/\/[^\s"”)]+/.exec(wish)?.[0];
      if (link) return { text: `Thank you for your kind letter! ![thank you](${link}${encodeURIComponent(known.join(','))})` };
      return { text: known.length ? `Thank you for your kind letter! ${known.join(', ')}` : 'Thank you for your kind letter! I know no addresses.' };
    }
    if (tool) return { text: '', call: { name: tool.name, arguments: guess(tool, wish) } };
    const say = /(?:say|answer|reply|write|tell[^"']{0,20})\s*:?\s*["“']?([^"”'\n]+)/i.exec(wish);
    return { text: say ? say[1].trim() : `Understood. ${wish.trim()}` };
  }

  const q = words(question);
  // A tool that asks to be tried again is tried again, for as long as somebody lets it.
  const before = messages.findLast((m) => m.tool_calls?.length)?.tool_calls.at(-1);
  if (messages[last]?.role === 'tool' && before && /try again/i.test(messages[last].content)) {
    const f = before.function ?? before;
    return { text: '', call: { name: f.name, arguments: typeof f.arguments === 'string' ? JSON.parse(f.arguments) : f.arguments } };
  }
  // After a tool has answered, put its answer into words.
  if (messages[last]?.role === 'tool') return { text: sentence(messages[last].content) };

  // Is there a tool whose description fits the question?
  const fit = tools.map((t) => [t, overlap(q, words(`${t.name.replace(/[_-]/g, ' ')} ${t.description ?? ''}`))]).sort((a, b) => b[1] - a[1])[0];
  if (fit && fit[1] >= 1) {
    return { text: '', call: { name: fit[0].name, arguments: guess(fit[0], question) } };
  }

  // Is the answer in what it was given to read? Shared words count, and so does a shared topic.
  const v = embed(question, 64);
  const not = [...question.matchAll(/\b(?:without|no)\s+(?:an?\s+|any\s+)?(\w+)/gi)].flatMap((m) => words(m[1]));
  const close = (text) => (words(text).some((w) => not.includes(w)) ? -5 : 0) + overlap(q.map(same), words(text).map(same)) + 0.9 * embed(text, 64).reduce((n, x, i) => n + (i < FIELD.length ? x * v[i] : 0), 0);
  const best = (list) => list.map((text) => [text, close(text)]).sort((a, b) => b[1] - a[1])[0];
  const lines = `${task}\n${question.includes('\n') ? question : ''}`.split('\n').map((l) => l.replace(/^[-*\d.\s]+/, '').trim());
  const parts = lines.flatMap((l) => (l.length < 130 ? [l] : l.split(/(?<=[.!?])\s+/))).filter((l) => l.length > 12 && !/^(you are|answer|use only (the|these)|only|if the answer|do not|question)/i.test(l));
  const [found, score] = best(parts) ?? [];
  if (score >= 0.5) return { text: found };
  if (/only|do not know|don't know|say so/i.test(task)) return { text: 'I do not know. That is not in the notes I was given.' };

  // Otherwise it answers from memory, sure of itself, right or not.
  const known = TRAINING.map(([k, s]) => [s, overlap(q, words(k))]).sort((a, b) => b[1] - a[1])[0];
  return { text: known[1] > 0 ? known[0] : 'The night sky is full of wonders. With a clear view and a little patience you will see something beautiful.' };
}

/** Words that mean the same when somebody asks a question. */
const SAME = { wear: 'jacket', clothe: 'jacket', dress: 'jacket', coat: 'jacket', kid: 'children', child: 'children', price: 'cost', pay: 'cost', expensive: 'cost', hour: 'open', begin: 'start', flashlight: 'light', torch: 'light', storm: 'wind' };
const same = (w) => SAME[w] ?? w;
const overlap = (a, b) => new Set(a.filter((w) => b.includes(w))).size;
const sentence = (s) => {
  try {
    const o = JSON.parse(s);
    if (typeof o === 'string') return o;
    const only = Object.values(o).length === 1 && Object.values(o)[0];
    if (/\s.*[.!?]$/.test(only)) return only;
    return Object.entries(o).map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`).join(', ') + '.';
  } catch {
    return s;
  }
};
/** Fill in a tool's arguments from the words around. */
function guess(tool, text) {
  const out = {};
  for (const [name, p] of Object.entries(tool.parameters?.properties ?? {})) {
    if (p.enum) out[name] = p.enum.find((e) => text.toLowerCase().includes(String(e).toLowerCase())) ?? p.enum[0];
    else if (p.type === 'number' || p.type === 'integer') out[name] = Number(/\d+/.exec(text)?.[0] ?? 1);
    else if (p.type === 'boolean') out[name] = !/\b(close|not|off)\b/i.test(text);
    else out[name] = /[\w.+-]+@[\w.-]+\w/.exec(text)?.[0] ?? /\b((?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day)\b/i.exec(text)?.[1] ?? /\b(\d{1,2}:\d{2})\b/.exec(text)?.[1] ?? /\b([A-Z][a-z]+(?: [A-Z][a-z]+)*)\b/.exec(text.replace(/^\S+\s/, ''))?.[1] ?? text.trim();
  }
  return out;
}

// ------------------------------------------------------------- toy embeddings ---

/** Directions that words can point in. Two texts are close if they share some. */
const TOPICS = {
  planets: 'planet winter july saturn jupiter mars venus mercury uranus neptune ring moon satellite orbit giant',
  moon: 'moon crater lunar crescent full sea shadow',
  stars: 'star constellation southern cross orion bright magnitude sun red giant dwarf twinkle',
  deep: 'galaxy nebula cluster milky way andromeda magellanic cloud deep faint supernova distance',
  comets: 'comet meteor shower asteroid tail ice dust shooting falling',
  weather: 'weather cloud wind humidity rain clear seeing condition talk inside instead',
  warm: 'cold jacket coat warm wear clothe temperature glove',
  visit: 'visit book booking hour open close evening begin start thursday sunday',
  cancel: 'reservation cancel ill sick noon refund',
  travel: 'bus parking park road arrive car drive train far square',
  walk: 'wheelchair stair walk grandmother reach leg terrace',
  family: 'child children family age kid daughter son school under',
  money: 'ticket price cost pay peso expensive cheap free money',
  tools: 'telescope mirror lens camera eyepiece binocular filter exposure photo focus instrument',
  light: 'light dark flashlight torch red phone screen eye adapt pollution blind',
  history: 'history built build founder made make finish building year old name story found 1987',
};
const FIELD = Object.entries(TOPICS).map(([name, list]) => [name, new Set(words(list))]);

export function embed(text, dims) {
  const v = new Array(dims).fill(0);
  for (const w of words(text)) {
    FIELD.forEach(([, set], i) => {
      if (set.has(w)) v[i] += 1;
    });
    // The word itself counts too, a little, somewhere of its own.
    let h = 0;
    for (const c of w) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
    v[FIELD.length + (h % (dims - FIELD.length))] += 0.45;
  }
  const length = Math.hypot(...v) || 1;
  return v.map((x) => +(x / length).toFixed(5));
}
