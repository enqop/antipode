import { DurableObject } from 'cloudflare:workers';

// There is exactly one of these for every name, in the whole world.
export class Telescope extends DurableObject {
  book(hour, who) {
    // Write here: is the hour taken? If not, keep it.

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
