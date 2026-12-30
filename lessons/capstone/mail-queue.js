// Put it into a queue. If it fails, the queue tries again later.
export async function confirm(env, ctx, booking) {
  await env.MAIL.send(booking);
}

export async function send(env, { who, email, seat }) {
  await env.EMAIL.send({
    from: 'tickets@quieto.example', to: email,
    subject: `Seat ${seat} is yours`, text: `Dear ${who}, bring a warm coat.`,
  });
}
