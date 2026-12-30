// The order in which answers stand. In the files, the right one is where its author found it natural, and
// that is often the middle. Whoever notices that does not have to read. So the page mixes them: always the same
// way for the same question, and never when the answers are numbers, because those have an order of their own.

const number = (o) => /^[^\d]{0,14}\d/.test(o);

/** The places of the options in the order in which they are shown. */
export function mixed(options, key) {
  const places = options.map((_, i) => i);
  if (options.filter((o) => number(o.say ?? o)).length >= options.length - 1) return places;
  let seed = 2166136261;
  for (const c of key) seed = Math.imul(seed ^ c.codePointAt(0), 16777619);
  const dice = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5;
    return ((seed ^ (seed >>> 13)) >>> 0) / 2 ** 32;
  };
  for (let i = places.length - 1; i > 0; i--) {
    const j = Math.floor(dice() * (i + 1));
    [places[i], places[j]] = [places[j], places[i]];
  }
  return places;
}
