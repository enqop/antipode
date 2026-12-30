import { tools, hands } from './tools.js';

const MODEL = '@cf/google/gemma-4-26b-a4b-it';
const STEPS = 5;

export default {
  async fetch(request, env) {
    // Access has checked who this is.
    const who = request.headers.get('cf-access-authenticated-user-email');
    const messages = [
      { role: 'system', content: 'You help the visitors of the observatory. You have tools.' },
      { role: 'user', content: await request.text() },
    ];

    for (let step = 0; step < STEPS; step++) {
      const answer = await env.AI.run(MODEL, { messages, tools });
      const { message } = answer.choices[0];

      // No wish left: this is the answer.
      if (!message.tool_calls?.length) return new Response(message.content);

      messages.push(message);
      for (const call of message.tool_calls) {
        const { name, arguments: args } = call.function;
        console.log(`The model wants: ${name} ${args}`);

        const result = { error: 'Nobody has done anything yet' };

        messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
      }
    }
    return new Response('I could not finish this. Please call us.', { status: 500 });
  },
};
