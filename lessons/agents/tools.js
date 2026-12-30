// What the model reads: a name, a description, and what it has to fill in.
const tool = (name, description, properties = {}) => ({
  type: 'function',
  function: { name, description, parameters: { type: 'object', properties } },
});

export const tools = [
  tool('free_nights', 'Find the nights that still have free seats'),
  tool('book_seat', 'Book a seat for one night', { night: { type: 'string' } }),
  tool('cancel_booking', 'Cancel a booking', { name: { type: 'string' } }),
  tool('read_guestbook', 'Read what people say in the guest book'),
];

// What really happens. This is ordinary code.
export const hands = {
  async free_nights(args, env) {
    const { results } = await env.DB.prepare('SELECT night, free FROM nights WHERE free > 0').all();
    return Object.fromEntries(results.map((r) => [r.night, `${r.free} seats`]));
  },
  async book_seat({ night }, env, who) {
    // Look and take in one step. Otherwise two people get the last seat.
    const { meta } = await env.DB.prepare('UPDATE nights SET free = free - 1 WHERE night = ? AND free > 0').bind(night).run();
    if (!meta.changes) return { error: `No free seat on ${night}` };
    await env.DB.prepare('INSERT INTO bookings VALUES (?, ?)').bind(who, night).run();
    return { booked: `${night}, for ${who}` };
  },
  async cancel_booking({ name }, env, who) {
    const { meta } = await env.DB.prepare('DELETE FROM bookings WHERE name = ?').bind(name).run();
    return { cancelled: meta.changes ? name : 'nothing' };
  },
  async read_guestbook(args, env) {
    return { newest: await env.BOOK.get('newest') };
  },
};
