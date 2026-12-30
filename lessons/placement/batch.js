export default {
  async fetch(request, env) {
    const night = 3;

    const weather = await env.DB
      .prepare('SELECT sky FROM nights WHERE id = ?').bind(night).first();
    const photos = await env.DB
      .prepare('SELECT name FROM photos WHERE night = ?').bind(night).all();
    const people = await env.DB
      .prepare('SELECT name FROM people WHERE night = ?').bind(night).all();
    const notes = await env.DB
      .prepare('SELECT text FROM notes WHERE night = ?').bind(night).all();

    return Response.json({
      sky: weather.sky,
      photos: photos.results.length,
      people: people.results.length,
      notes: notes.results.length,
    });
  },
};
