export default {
  async fetch(request, env) {
    const { question, word } = await request.json();

    // Search with the word.
    const { results } = await env.DB
      .prepare('SELECT text FROM notes WHERE text LIKE ?')
      .bind(`%${word}%`)
      .all();

    // Search with the meaning.
    const { data } = await env.AI.run('@cf/baai/bge-m3', { text: [question] });
    const { matches } = await env.NOTES.query(data[0], { topK: 3, returnMetadata: 'all' });

    return Response.json({
      word: results.map((r) => r.text),
      meaning: matches.map((m) => ({ id: m.id, score: m.score, text: m.metadata.text })),
    });
  },
};
