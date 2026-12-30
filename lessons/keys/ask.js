import { status } from './status.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/ask') return ask(await request.text(), env);
    if (pathname === '/status') return status(env);
    return new Response('Quieto Observatory. Ask us something about the sky.');
  },
};

// A language model of another company answers. It wants to know who pays.
async function ask(question, env) {
  const answer = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'anthropic-version': '2023-06-01',
      'x-api-key': env.ANTHROPIC_API_KEY,
    },
    body: JSON.stringify({
      model: 'claude-haiku-5-5',
      max_tokens: 300,
      messages: [{ role: 'user', content: question }],
    }),
  });
  if (!answer.ok) return new Response('The sky is silent today.', { status: 502 });
  const { content } = await answer.json();
  return new Response(content[0].text);
}
