import { WorkflowEntrypoint } from 'cloudflare:workers';

export class Publish extends WorkflowEntrypoint {
  async run(event, step) {
    await step.do('write to Inés', () => this.env.EMAIL.send({
      from: 'telescope@quieto.example',
      to: 'ines@quieto.example',
      subject: 'May I publish this picture?',
      text: event.payload.picture,
    }));

    const answer = await step.waitForEvent('wait for Inés', {
      type: 'answer',
      timeout: '30 days',
    });

    if (answer.payload.yes) {
      await step.do('publish', async () => {
        const answer = await fetch('https://gallery.example/new', { method: 'POST' });
        return answer.status;
      });
    }
  }
}

export default {
  async fetch(request, env) {
    // Inés presses the button in the email.
    if (request.method === 'POST') {
      const waiting = await env.PUBLISH.get('comet');
      await waiting.sendEvent({ type: 'answer', payload: { yes: true } });
      return new Response('Thank you, Inés');
    }
    await env.PUBLISH.create({ id: 'comet', params: { picture: 'comet-7.jpg' } });
    return new Response('Inés has been asked');
  },
};
