import { readCatalogue } from './catalogue.js';

export default {
  async fetch(request) {
    const stars = readCatalogue();

    const name = new URL(request.url).searchParams.get('star');
    return Response.json(stars.get(name));
  },
};
