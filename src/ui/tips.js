// Explanations of words, where the words are.
import { h } from './dom.js';
import { glossary } from '../content/glossary.js';

let tip = null;
let owner = null;
const close = () => {
  tip?.remove();
  owner?.removeAttribute('aria-describedby');
  owner?.setAttribute('aria-expanded', 'false');
  tip = owner = null;
};

export function tips() {
  document.addEventListener('click', (e) => {
    const t = e.target.closest?.('.term');
    const same = t && t === owner;
    if (!e.target.closest?.('.tip')) close();
    if (!t || same) return;
    owner = t;
    tip = h('.tip', { role: 'tooltip', id: 'tip' }, h('strong', t.dataset.term.replace(/^./, (c) => c.toUpperCase())), glossary[t.dataset.term]);
    // Right after the word, so that a screen reader finds it there too.
    document.body.append(tip);
    t.setAttribute('aria-describedby', 'tip');
    t.setAttribute('aria-expanded', 'true');
    const a = t.getBoundingClientRect();
    const b = tip.getBoundingClientRect();
    const x = Math.max(12, Math.min(innerWidth - b.width - 12, a.left));
    const below = a.bottom + b.height + 16 < innerHeight;
    tip.style.left = `${x + scrollX}px`;
    tip.style.top = `${(below ? a.bottom + 8 : a.top - b.height - 8) + scrollY}px`;
  });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && close());
  addEventListener('hashchange', close);
}
