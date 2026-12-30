import { stars } from './stars.js';

// The two telescopes made one list each, and some stars are on both.
// Which positions appear twice?
export default {
  async fetch(request) {
    const twice = [];
    for (let i = 0; i < stars.length; i++) {
      for (let j = i + 1; j < stars.length; j++) {
        if (stars[i].position === stars[j].position) twice.push(stars[i].name);
      }
    }
    return Response.json({ stars: stars.length, twice: twice.length });
  },
};
