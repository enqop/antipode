import { WorkflowEntrypoint } from 'cloudflare:workers';

export class Night extends WorkflowEntrypoint {
  async run(event, step) {
    await ask('dome.example/open');

    for (const target of event.payload.targets) {
      await ask(`camera.example/${target}`); // eight minutes of light
    }

    await ask('dome.example/close');
  }
}

export default {
  async fetch(request, env) {
    const targets = ['Moon', 'Saturn', 'Carina', 'Orion', 'Comet'];
    const night = await env.NIGHT.create({ params: { targets } });
    return new Response(`The night ${night.id} begins`);
  },
};

async function ask(what) {
  const answer = await fetch(`https://${what}`, { method: 'POST' });
  if (!answer.ok) throw new Error(await answer.text());
}
