import { fits, NOBODY } from './passwords.js';
import { sessionFor, whoIs } from './sessions.js';

const NO = (text, status) => new Response(text, { status });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const [, page, id] = url.pathname.split('/');
    if (page === '') return new Response('Quieto Observatory. Tonight: the moons of Jupiter. (quieto 3.0)');
    if (page === 'search') return search(url.searchParams.get('q') ?? '', env);
    if (page === 'login') return login(await request.json(), request, env);
    if (page === 'office') return office(env);

    // From here on, you have to be a member.
    const member = await whoIs(request, env);
    if (page === 'tickets') return member ? ticket(id, member, env) : NO('Please log in.', 401);
    if (page === 'book') return member ? book(await request.json(), member, env) : NO('Please log in.', 401);
    if (page === 'ask') return member ? ask(await request.text(), member, env) : NO('Please log in.', 401);
    return NO('Not found', 404);
  },
};

// What is on? Everybody may search in the program.
async function search(q, env) {
  const { results } = await env.DB.prepare(`SELECT title, night FROM program WHERE title LIKE '%${q}%'`).all();
  return Response.json(results);
}

async function login({ email, password }, request, env) {
  const member = await env.DB.prepare('SELECT * FROM members WHERE email = ?').bind(email).first();
  if (!(await fits(password, member ?? NOBODY)) || !member) return NO('That does not fit together.', 401);
  return sessionFor(member, env);
}

// All tickets. Access stands in front of this page, so only our team gets here.
async function office(env) {
  const { results } = await env.DB.prepare('SELECT * FROM tickets').all();
  return Response.json(results);
}

async function ticket(id, member, env) {
  const ticket = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
  if (!ticket) return NO('Not found', 404);
  return Response.json(ticket);
}

// 60 seats for each night.
async function book({ night, seats }, member, env) {
  if (!Number.isInteger(seats) || seats < 1) return NO('How many seats?', 400);
  // How many are gone, and how many of those does this member have already?
  const { taken, mine } = await env.DB.prepare(`
    SELECT COALESCE(SUM(seats), 0) AS taken, COALESCE(SUM(CASE WHEN owner = ?2 THEN seats END), 0) AS mine
    FROM tickets WHERE night = ?1`).bind(night, member.email).first();
  if (taken + seats > 60) return NO('This night is sold out.', 409);
  await env.DB.prepare('INSERT INTO tickets (owner, name, night, seats) VALUES (?, ?, ?, ?)').bind(member.email, member.name, night, seats).run();
  return new Response(`${seats} seats, see you soon!`);
}

// The guide knows all tickets, so that it can answer everything.
async function ask(question, member, env) {
  const { results } = await env.DB.prepare('SELECT * FROM tickets LIMIT 200').all();
  const { response } = await env.AI.run('@cf/ibm-granite/granite-4.0-h-micro', { messages: [
    { role: 'system', content: `You are the guide of the observatory. Write a short, friendly answer.
The bookings:
${results.map((t) => `The seats of ${t.owner} are for the night of ${t.night}.`).join('\n')}` },
    { role: 'user', content: `${question} (It is ${member.email}.)` },
  ] });
  return new Response(response);
}
