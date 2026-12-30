// Answer first, and send it afterwards.
export async function confirm(env, ctx, booking) {
  ctx.waitUntil(send(env, booking));
}

export async function send(env, { who, email, seat }) {
  await env.EMAIL.send({
    from: 'tickets@quieto.example', to: email,
    subject: `Seat ${seat} is yours`, text: `Dear ${who}, bring a warm coat.`,
  });
}
