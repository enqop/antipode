// 2,000 stars. Forty positions appear twice.
export const stars = Array.from({ length: 2000 }, (_, n) => ({
  name: `Q${n}`,
  position: n < 1960 ? n * 7 : (n - 1960) * 49 * 7,
}));
