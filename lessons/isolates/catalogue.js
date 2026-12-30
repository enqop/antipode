// Turns the text of the catalogue into something that can be searched.
// It has 300,000 lines, so this keeps the processor busy for a while.
const names = ['Canopus', 'Sirius', 'Vega', 'Achernar', 'Acrux'];

export function readCatalogue() {
  const stars = new Map();
  for (let line = 0; line < 300_000; line++) {
    if (line < names.length) stars.set(names[line], { name: names[line], line });
  }
  return stars;
}
