// The night sky of the lessons. Every part is a constellation and every lesson a
// star. A star lights up when its lesson is done, and fades slowly afterwards,
// until somebody looks at it again.

import { h, svg } from './dom.js';
import { lessons } from '../content/curriculum.js';
import { progress } from './progress.js';

/** Where the stars are, on a tile of 300 by 200, and which of them belong together. */
const SHAPES = {
  far: { stars: [[42, 150], [112, 62], [176, 118], [252, 48]], lines: [[0, 1], [1, 2], [2, 3]] },
  near: { stars: [[70, 118], [150, 52], [228, 124]], lines: [[0, 1], [1, 2], [2, 0]] },
  code: { stars: [[38, 60], [106, 88], [168, 64], [214, 122], [262, 158]], lines: [[0, 1], [1, 2], [2, 3], [1, 3], [3, 4]] },
  state: { stars: [[36, 96], [84, 48], [146, 40], [198, 74], [172, 128], [108, 144], [232, 132], [268, 76]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [4, 6], [6, 7]] },
  later: { stars: [[52, 58], [150, 104], [250, 142]], lines: [[0, 1], [1, 2]] },
  guard: { stars: [[72, 150], [72, 72], [150, 34], [228, 72], [228, 150]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  mind: { stars: [[62, 100], [138, 46], [146, 148], [238, 92]], lines: [[0, 1], [0, 2], [1, 3], [2, 3], [1, 2]] },
  // An eye.
  stranger: { stars: [[26, 100], [66, 64], [110, 44], [158, 38], [206, 50], [246, 76], [274, 104], [236, 134], [190, 156], [140, 162], [90, 146], [130, 96], [172, 100]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 0], [11, 12]] },
  run: { stars: [[30, 132], [82, 84], [136, 108], [186, 62], [232, 94], [270, 40]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] },
};

/** The same faint stars every time, so that the sky does not jump. */
const dust = (seed) => {
  let x = seed * 7919 + 17;
  const next = () => ((x = (x * 48271) % 2147483647) / 2147483647);
  return Array.from({ length: 34 }, () => svg('circle', { cx: (next() * 300).toFixed(1), cy: (next() * 200).toFixed(1), r: (0.4 + next() * 0.7).toFixed(2), class: 'dust' }));
};

const star = (x, y, r) => {
  const k = r * 0.3;
  return `M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}z`;
};

/** One constellation. The list next to it says the same in words, so this is only a picture. */
export function constellation(part, { names = false } = {}) {
  const { stars, lines } = SHAPES[part.id];
  const own = lessons.filter((l) => l.part === part.id);
  const next = progress.next()?.id;
  const el = svg('svg', { class: 'sky', viewBox: '0 0 300 200', 'aria-hidden': 'true' }, dust(part.title.length * 31 + own.length),
    lines.map(([a, b]) => svg('line', { x1: stars[a][0], y1: stars[a][1], x2: stars[b][0], y2: stars[b][1], class: progress.part(own[a].id) === 1 && progress.part(own[b].id) === 1 ? 'link lit' : 'link' })),
    own.map((l, i) => {
      const [x, y] = stars[i];
      const part = progress.part(l.id);
      const light = progress.light(l.id);
      return svg('a', { href: `#${l.id}`, tabindex: '-1', class: 'star', 'data-id': l.id },
        svg('circle', { cx: x, cy: y, r: 20, fill: 'transparent' }),
        l.id === next ? svg('circle', { cx: x, cy: y, r: 13, class: 'here' }) : null,
        svg('path', { d: star(x, y, part === 1 ? 12 : part > 0 ? 9 : 6.5), class: part === 1 ? 'on' : part > 0 ? 'half' : 'off', style: part === 1 ? `opacity:${light}` : null }),
        names ? svg('text', { x: Math.min(240, Math.max(60, x)), y: y + 26, 'text-anchor': 'middle' }, l.title) : null,
        svg('title', {}, l.title));
    }));
  return el;
}

/** Pointing at a line of the list makes its star larger, and the other way round. */
export function pairs(root) {
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) root.addEventListener(type, (e) => {
    const id = e.target.closest?.('[data-id]')?.dataset.id;
    if (!id) return;
    const on = type === 'pointerover' || type === 'focusin';
    for (const x of root.querySelectorAll(`[data-id="${id}"]`)) x.classList.toggle('near', on);
  });
  return root;
}
