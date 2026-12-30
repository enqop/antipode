export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const steps = Number(url.searchParams.get('questions'));

    // The page of one observation. Each question needs
    // the answer to the one before.
    let id = 1;
    for (let i = 0; i < steps; i++) {
      const row = await env.DB
        .prepare('SELECT next FROM observations WHERE id = ?')
        .bind(id)
        .first();
      id = row.next;
    }
    return new Response(`Observation ${id}`);
  },
};
