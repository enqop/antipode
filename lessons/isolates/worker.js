let visitors = 0;

export default {
  async fetch(request) {
    visitors = visitors + 1;
    return new Response(`${visitors}`);
  },
};
