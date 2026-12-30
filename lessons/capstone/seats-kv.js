// The number of free seats is in KV. It can be read quickly from everywhere.
export async function takeSeat(env, who) {
  const left = Number((await env.SEATS.get('left')) ?? 60);
  if (left === 0) return null;
  await env.SEATS.put('left', String(left - 1));
  return 61 - left;
}
