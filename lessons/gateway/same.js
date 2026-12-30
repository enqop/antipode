const MODEL = '@cf/openai/gpt-oss-120b';

export default {
  async fetch(request, env) {
    const question = await request.text();
    const time = new Date().toISOString();
    const messages = [
      { role: 'system', content: await env.NOTES.get('guide') },
      { role: 'user', content: question },
    ];

    const answer = await env.AI.run(MODEL, { messages }, {
      gateway: { id: 'quieto', cacheTtl: 3600 },
    });

    return new Response(answer.choices[0].message.content);
  },
};
