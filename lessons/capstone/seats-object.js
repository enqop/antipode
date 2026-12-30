// One Durable Object decides. It is the only one who knows how many are left.
export async function takeSeat(env, who) {
  return env.EVENING.getByName('comet').take(who);
}
