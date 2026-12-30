// Where is the sun, seen from Cerro Quieto? Good to about a minute.
const LATITUDE = -24.6;
const LONGITUDE = -70.4;
const rad = Math.PI / 180;

export function sunIsDown(date) {
  const days = date / 86_400_000 - 10_957.5; // since noon on 1 January 2000
  const mean = (357.53 + 0.9856003 * days) * rad;
  const sun = (280.46 + 0.9856474 * days + 1.915 * Math.sin(mean) + 0.02 * Math.sin(2 * mean)) * rad;
  const tilt = 23.44 * rad;
  const up = Math.asin(Math.sin(tilt) * Math.sin(sun));
  const along = Math.atan2(Math.cos(tilt) * Math.sin(sun), Math.cos(sun));
  const hour = (280.46 + 360.9856474 * days + LONGITUDE) * rad - along;
  const height = Math.asin(
    Math.sin(LATITUDE * rad) * Math.sin(up) + Math.cos(LATITUDE * rad) * Math.cos(up) * Math.cos(hour),
  );
  return height / rad < -0.83;
}
