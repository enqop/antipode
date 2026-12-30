import type { Evening } from './evening.ts';

export type Letter = { code: string };

/**
 * A queue delivers every message at least once. That is a promise that nothing gets
 * lost, and a warning: some of it comes twice. So we ask first if the letter was sent.
 */
export async function deliver(batch: MessageBatch<Letter>, env: Env, evening: DurableObjectStub<Evening>): Promise<void> {
  for (const message of batch.messages) {
    const { code } = message.body;
    try {
      const to = await evening.letter(code);
      if (to) {
        await send(to, env);
        await evening.sent(code);
      }
      message.ack();
    } catch (e) {
      console.warn({ what: 'a letter has to wait', attempt: message.attempts, why: String(e) });
      message.retry({ delaySeconds: Math.min(3600, 15 * 2 ** message.attempts) });
    }
  }
}

async function send({ name, email, seats, code }: { name: string; email: string; seats: number; code: string }, env: Env): Promise<void> {
  const subject = seats === 1 ? 'Your seat for the comet' : `Your ${seats} seats for the comet`;
  if (!env.EMAIL) return console.log({ what: 'a letter, only in the log', subject });
  await env.EMAIL.send({
    from: 'tickets@quieto.example', to: email, subject,
    text: `Dear ${name},\n\nwe look forward to tonight. Bring a warm coat: it gets cold up here.\n\nYour code for the door: ${code}\n\nYou cannot come? Give your seat back on the page, and somebody else can.`,
  });
}
