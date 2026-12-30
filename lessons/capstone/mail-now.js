// Send it at once. The visitor waits until it is done.
export async function confirm(env, ctx, booking) {
  await send(env, booking);
}

export async function send(env, { who, email, seat }) {
  await env.EMAIL.send({
    from: 'tickets@quieto.example', to: email,
    subject: `Seat ${seat} is yours`, text: `Dear ${who}, bring a warm coat.`,
  });
}
