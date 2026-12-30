// The handbook of the observatory, cut into notes. x and y are only for the drawing.

export const NOTES = [
  ['jacket', 'It is cold on the mountain at night. Bring a warm jacket.', 0.12, 0.2],
  ['wind', 'If the wind is stronger than 15 metres per second, the dome stays closed.', 0.2, 0.36],
  ['clouds', 'When there are clouds, there is a talk inside instead.', 0.07, 0.48],
  ['hours', 'We are open from Thursday to Sunday, from 21:00 to 24:00.', 0.62, 0.1],
  ['tickets', 'A ticket costs 8,000 pesos. Children under 12 pay nothing.', 0.86, 0.3],
  ['cancel', 'You can cancel a reservation until noon of the same day.', 0.74, 0.18],
  ['bus', 'The bus leaves from the main square of Vicuña at 20:00 and goes back at 00:30.', 0.8, 0.52],
  ['parking', 'There is parking for twenty cars. Drive the last road without high beams.', 0.9, 0.64],
  ['wheelchair', 'The terrace can be reached with a wheelchair, the dome cannot.', 0.66, 0.42],
  ['red', 'Use only red light outside. White light blinds the eyes for twenty minutes.', 0.36, 0.62],
  ['phone', 'Please switch off the screen of your phone before you step outside.', 0.28, 0.74],
  ['saturn', 'In winter, the rings of Saturn can be seen in the small telescope.', 0.44, 0.88],
  ['clouds2', 'The Magellanic Clouds are two small galaxies. You can see them without a telescope.', 0.66, 0.8],
  ['mirror', 'The mirror of the large telescope is cleaned with dry ice twice a year.', 0.3, 0.94],
  ['mule', 'The building was finished in 1987 by eleven people and a mule.', 0.9, 0.86],
].map(([id, text, x, y]) => ({ id, text, x, y }));
