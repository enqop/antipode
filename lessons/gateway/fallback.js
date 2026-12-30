const FIRST = '@cf/openai/gpt-oss-120b';
const SECOND = '@cf/google/gemma-4-26b-a4b-it';

export default {
  async fetch(request, env) {
    const question = await request.text();
    const messages = [
      { role: 'system', content: await env.NOTES.get('guide') },
      { role: 'user', content: question },
    ];
    const ask = async (model) => {
      const answer = await env.AI.run(model, { messages }, { gateway: { id: 'quieto', cacheTtl: 3600 } });
      return new Response(answer.choices[0].message.content);
    };

    return await ask(FIRST);
  },
};
