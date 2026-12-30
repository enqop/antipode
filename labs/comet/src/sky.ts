// What the telescope sees in this minute. There is no telescope in this repository, so
// it is drawn: the same minute gives the same picture, everywhere.

const W = 1200;
const H = 640;
const dice = (seed: number) => () => ((seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 2 ** 32);

export function sky(minute: number): string {
  const r = dice(80_000);
  const stars = Array.from({ length: 160 }, () => `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * H * 0.85).toFixed(0)}" r="${(0.6 + r() ** 4 * 2.6).toFixed(1)}"/>`).join('');
  // It crosses the picture in eight hours.
  const t = (minute % 480) / 480;
  const x = W * (1.02 - 1.04 * t);
  const y = 110 + 220 * (2 * t - 1) ** 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="A comet over a dark mountain">
<rect width="${W}" height="${H}" fill="#171a3d"/><rect y="${H * 0.5}" width="${W}" height="${H}" fill="#2b2a63"/><rect y="${H * 0.68}" width="${W}" height="${H}" fill="#7a3f68"/><rect y="${H * 0.8}" width="${W}" height="${H}" fill="#e2694a"/>
<g fill="#f4efff">${stars}</g>
<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(-24)"><path d="M0-9 L420-46 Q300 0 420 30 L0 9Z" fill="#8ea6ff" opacity=".35"/><path d="M0-6 L300-16 Q230 0 300 12 L0 6Z" fill="#dfe6ff" opacity=".6"/><circle r="11" fill="#fff"/></g>
<path d="M0 ${H} V560 L160 520 330 548 520 470 610 492 700 476 860 540 1010 505 1200 556 V${H}Z" fill="#0d0f24"/><path d="M560 478a44 44 0 0 1 88 0v22h-88Z" fill="#0d0f24"/></svg>`;
}
