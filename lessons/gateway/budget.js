const MODEL = '@cf/openai/gpt-oss-120b';

export default {
  async fetch(request, env) {
    const question = await request.text();
    const messages = [
      { role: 'system', content: await env.NOTES.get('guide') },
      { role: 'user', content: question },
    ];

    try {
      const answer = await env.AI.run(MODEL, { messages }, {
        gateway: {
          id: 'quieto',
          cacheTtl: 3600,
          // Written on every question, so that you can see later who asked.
          metadata: { user_id: request.headers.get('x-user') },
        },
      });
      return new Response(answer.choices[0].message.content);
    } catch (error) {
      console.log(error.message);
      return new Response('That is enough for today. Please come back tomorrow.', { status: 429 });
    }
  },
};
