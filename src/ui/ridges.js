import { svg } from './dom.js';

/** Three ridges and a dome, cut like paper. */
export function ridges() {
  return svg('svg', { class: 'ridges', viewBox: '0 0 1200 540', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' },
    svg('path', { d: 'M0 210 90 172 170 196 280 120 352 158 430 134 540 190 640 150 742 176 850 98 930 140 1010 112 1100 168 1200 130V540H0z', fill: 'var(--ridge-1)' }),
    svg('path', { d: 'M0 290 120 238 220 268 330 206 450 262 560 236 690 280 800 214 880 168 948 160 1010 166 1080 214 1200 262V540H0z', fill: 'var(--ridge-2)' }),
    // the observatory on the second ridge
    svg('g', { transform: 'translate(944 162)' },
      svg('path', { d: 'M-34 2h68v-22h-68z', fill: 'var(--ridge-3)' }),
      svg('path', { d: 'M-31-20a31 31 0 0 1 62 0z', fill: 'var(--foreground)' }),
      svg('path', { d: 'M4-20-1-50a31 31 0 0 1 14 2l3 28z', fill: 'var(--ridge-3)' }),
      svg('path', { d: 'M-5-6h10v8H-5z', fill: 'var(--background)' })),
    svg('path', { d: 'M0 372 160 320 300 350 470 306 640 356 800 318 960 352 1090 316 1200 344V540H0z', fill: 'var(--ridge-3)' }));
}
