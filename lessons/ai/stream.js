const MODEL = '@cf/google/gemma-4-26b-a4b-it';

export default {
  async fetch(request, env) {
    const question = await request.text();
    const messages = [
      { role: 'system', content: await env.NOTES.get('guide') },
      { role: 'user', content: question },
    ];

    const stream = false;
    const answer = await env.AI.run(MODEL, {
      messages, stream, max_tokens: 300,
      chat_template_kwargs: { enable_thinking: false }, // answer at once
    });

    if (stream) {
      return new Response(answer, { headers: { 'content-type': 'text/event-stream' } });
    }
    return new Response(answer.choices[0].message.content);
  },
};
