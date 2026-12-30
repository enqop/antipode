const MEASURE = '@cf/baai/bge-m3';
const WRITE = '@cf/google/gemma-4-26b-a4b-it';

export default {
  async fetch(request, env) {
    if (request.method === 'PUT') {
      // Save a note: its text, and the direction it points in.
      const { id, text } = await request.json();
      const { data } = await env.AI.run(MEASURE, { text: [text] });
      await env.NOTES.upsert([{ id, values: data[0], metadata: { text } }]);
      return new Response('Saved');
    }

    const question = await request.text();
    const { data } = await env.AI.run(MEASURE, { text: [question] });
    const { matches } = await env.NOTES.query(data[0], { topK: 3, returnMetadata: 'all' });
    const notes = matches.map((m) => m.metadata.text).join('\n');

    const answer = await env.AI.run(WRITE, {
      messages: [
        { role: 'system', content: `Answer only from these notes. If the answer is not there, say so.\n${notes}` },
        { role: 'user', content: question },
      ],
    });
    return new Response(answer.choices[0].message.content);
  },
};
