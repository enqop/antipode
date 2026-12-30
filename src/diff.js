// What is different between two texts, line by line. Small, because our files are small.

/** [' ' | '-' | '+', line], with `around` lines before and after each change. Gaps are ['…', '']. */
export function diff(before, after, around = 1) {
  const a = before.split('\n');
  const b = after.split('\n');
  // The longest list of lines that both have, counted from the end.
  const n = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) n[i][j] = a[i] === b[j] ? n[i + 1][j + 1] + 1 : Math.max(n[i + 1][j], n[i][j + 1]);
  const all = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) (all.push([' ', a[i]]), i++, j++);
    else if (i < a.length && (j === b.length || n[i + 1][j] >= n[i][j + 1])) all.push(['-', a[i++]]);
    else all.push(['+', b[j++]]);
  }
  const near = all.map((_, k) => all.slice(Math.max(0, k - around), k + around + 1).some(([m]) => m !== ' '));
  const out = [];
  all.forEach((line, k) => {
    if (near[k]) out.push(line);
    else if (out.length && out.at(-1)[0] !== '…' && near.slice(k).includes(true)) out.push(['…', '']);
  });
  return out;
}

/** The same as text, for people and for a colored listing. */
export const diffText = (before, after, around) => diff(before, after, around).map(([m, line]) => (m === '…' ? '  …' : `${m} ${line}`)).join('\n');
