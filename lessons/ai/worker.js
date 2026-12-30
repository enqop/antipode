const MODEL = '@cf/google/gemma-4-26b-a4b-it';

const NOTES = `
The observatory is open from Thursday to Sunday, from 21:00 to 24:00.
A ticket costs 8,000 pesos, and children under 12 pay nothing.
It is cold on the mountain at night, so bring a warm jacket.
`;

export default {
  async fetch(request, env) {
    const question = await request.text();

    const answer = await env.AI.run(MODEL, {
      messages: [
        { role: 'user', content: question },
      ],
      max_tokens: 100,
      // This model can think before it answers. You pay for that, and opening hours do not need it.
      chat_template_kwargs: { enable_thinking: false },
    });

    return new Response(answer.choices[0].message.content);
  },
};
