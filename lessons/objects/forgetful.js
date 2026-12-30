import { DurableObject } from 'cloudflare:workers';

export class Telescope extends DurableObject {
  bookings = new Map();

  book(hour, who) {
    if (this.bookings.has(hour)) {
      return { ok: false, who: this.bookings.get(hour) };
    }
    this.bookings.set(hour, who);
    return { ok: true, who };
  }
}

export default {
  async fetch(request, env) {
    const { hour, who } = await request.json();

    const telescope = env.TELESCOPE.getByName('main');
    return Response.json(await telescope.book(hour, who));
  },
};
