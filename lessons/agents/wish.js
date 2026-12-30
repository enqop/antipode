import { tools } from './tools.js';

const MODEL = '@cf/google/gemma-4-26b-a4b-it';

export default {
  async fetch(request, env) {
    const messages = [
      { role: 'system', content: 'You help the visitors of the observatory. You have tools.' },
      { role: 'user', content: await request.text() },
    ];

    const answer = await env.AI.run(MODEL, { messages, tools });

    return Response.json(answer.choices[0].message);
  },
};
