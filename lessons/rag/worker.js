const MEASURE = '@cf/baai/bge-m3';
const WRITE = '@cf/google/gemma-4-26b-a4b-it';

export default {
  async fetch(request, env) {
    const question = await request.text();

    // 1. Turn the question into a list of numbers.
    const { data } = await env.AI.run(MEASURE, { text: [question] });
    const direction = data[0];

    // 2. Find the notes that fit. For now: all of them.
    const notes = await env.PAGES.get('handbook');

    // 3. Let the model answer from these notes.
    const answer = await env.AI.run(WRITE, {
      messages: [
        { role: 'system', content: `Answer only from these notes. If the answer is not there, say so.\n${notes}` },
        { role: 'user', content: question },
      ],
    });
    return new Response(answer.choices[0].message.content);
  },
};
