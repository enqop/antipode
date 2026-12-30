export default {
  async fetch(request, env) {
    const notice = await env.NOTICES.get('tonight');

    return new Response(notice ?? 'no notice');
  },
};
