// Where things are, and how long light needs to get there.

/** Cloudflare data centers used in the simulation: a selection of the real ones,
 *  under their real names, which are the codes of the nearest airport. */
const COLOS = {
  LIS: ['Lisbon', 38.8, -9.1], MAD: ['Madrid', 40.5, -3.6], LHR: ['London', 51.5, -0.5],
  CDG: ['Paris', 49.0, 2.5], AMS: ['Amsterdam', 52.3, 4.8], FRA: ['Frankfurt', 50.0, 8.6],
  WAW: ['Warsaw', 52.2, 21.0], ARN: ['Stockholm', 59.7, 17.9], ATH: ['Athens', 37.9, 23.9],
  IST: ['Istanbul', 41.3, 28.7], CAI: ['Cairo', 30.1, 31.4], LOS: ['Lagos', 6.6, 3.3],
  NBO: ['Nairobi', -1.3, 36.9], JNB: ['Johannesburg', -26.1, 28.2], CPT: ['Cape Town', -34.0, 18.6],
  DXB: ['Dubai', 25.3, 55.4], KHI: ['Karachi', 24.9, 67.2], BOM: ['Mumbai', 19.1, 72.9],
  DEL: ['New Delhi', 28.6, 77.1], CMB: ['Colombo', 7.2, 79.9], BKK: ['Bangkok', 13.7, 100.7],
  SIN: ['Singapore', 1.4, 104.0], CGK: ['Jakarta', -6.1, 106.7], MNL: ['Manila', 14.5, 121.0],
  HKG: ['Hong Kong', 22.3, 113.9], TPE: ['Taipei', 25.1, 121.2], ICN: ['Seoul', 37.5, 126.4],
  NRT: ['Tokyo', 35.8, 140.4], KIX: ['Osaka', 34.4, 135.2], PER: ['Perth', -31.9, 116.0],
  SYD: ['Sydney', -33.9, 151.2], AKL: ['Auckland', -37.0, 174.8], HNL: ['Honolulu', 21.3, -157.9],
  SEA: ['Seattle', 47.4, -122.3], SJC: ['San Jose', 37.4, -121.9], LAX: ['Los Angeles', 33.9, -118.4],
  DEN: ['Denver', 39.9, -104.7], DFW: ['Dallas', 32.9, -97.0], ORD: ['Chicago', 42.0, -87.9],
  YYZ: ['Toronto', 43.7, -79.6], EWR: ['Newark', 40.7, -74.2], IAD: ['Ashburn', 39.0, -77.5],
  MIA: ['Miami', 25.8, -80.3], MEX: ['Mexico City', 19.4, -99.1], BOG: ['Bogotá', 4.7, -74.1],
  LIM: ['Lima', -12.0, -77.1], GRU: ['São Paulo', -23.4, -46.5], EZE: ['Buenos Aires', -34.8, -58.5],
  SCL: ['Santiago', -33.4, -70.8],
};

/** People who look at the sky. */
const CITIES = {
  lisbon: ['Lisbon', 'PT', 38.7, -9.1], madrid: ['Madrid', 'ES', 40.4, -3.7], london: ['London', 'GB', 51.5, -0.1],
  paris: ['Paris', 'FR', 48.9, 2.3], berlin: ['Berlin', 'DE', 52.5, 13.4], warsaw: ['Warsaw', 'PL', 52.2, 21.0],
  stockholm: ['Stockholm', 'SE', 59.3, 18.1], istanbul: ['Istanbul', 'TR', 41.0, 29.0], cairo: ['Cairo', 'EG', 30.0, 31.2],
  lagos: ['Lagos', 'NG', 6.5, 3.4], nairobi: ['Nairobi', 'KE', -1.3, 36.8], capetown: ['Cape Town', 'ZA', -33.9, 18.4],
  dubai: ['Dubai', 'AE', 25.2, 55.3], mumbai: ['Mumbai', 'IN', 19.1, 72.9], delhi: ['Delhi', 'IN', 28.6, 77.2],
  bangkok: ['Bangkok', 'TH', 13.8, 100.5], singapore: ['Singapore', 'SG', 1.35, 103.8], jakarta: ['Jakarta', 'ID', -6.2, 106.8],
  hongkong: ['Hong Kong', 'HK', 22.3, 114.2], seoul: ['Seoul', 'KR', 37.6, 127.0], tokyo: ['Tokyo', 'JP', 35.7, 139.7],
  osaka: ['Osaka', 'JP', 34.7, 135.5], perth: ['Perth', 'AU', -31.95, 115.9], sydney: ['Sydney', 'AU', -33.9, 151.2],
  auckland: ['Auckland', 'NZ', -36.8, 174.8], honolulu: ['Honolulu', 'US', 21.3, -157.9], seattle: ['Seattle', 'US', 47.6, -122.3],
  sanfrancisco: ['San Francisco', 'US', 37.8, -122.4], denver: ['Denver', 'US', 39.7, -105.0], chicago: ['Chicago', 'US', 41.9, -87.6],
  toronto: ['Toronto', 'CA', 43.7, -79.4], newyork: ['New York', 'US', 40.7, -74.0], miami: ['Miami', 'US', 25.8, -80.2],
  mexico: ['Mexico City', 'MX', 19.4, -99.1], bogota: ['Bogotá', 'CO', 4.7, -74.1], lima: ['Lima', 'PE', -12.0, -77.0],
  saopaulo: ['São Paulo', 'BR', -23.6, -46.6], buenosaires: ['Buenos Aires', 'AR', -34.6, -58.4], santiago: ['Santiago', 'CL', -33.4, -70.7],
};

/** The observatory. The mountain is made up. The desert is real. */
export const MOUNTAIN = { id: 'quieto', kind: 'origin', name: 'Cerro Quieto', country: 'CL', lat: -24.6, lon: -70.4 };

export const colos = Object.entries(COLOS).map(([id, [name, lat, lon]]) => ({ id, kind: 'colo', name, lat, lon }));
export const cities = Object.entries(CITIES).map(([id, [name, country, lat, lon]]) => ({ id, kind: 'city', name, country, lat, lon }));

const all = new Map([...colos, ...cities, MOUNTAIN].map((p) => [p.id, p]));

/** Find a place by its id, or make one from coordinates. */
export function place(p) {
  if (!p) throw new Error('No place given.');
  if (typeof p === 'object') return p;
  const found = all.get(p) || all.get(p.toUpperCase()) || all.get(p.toLowerCase().replace(/[^a-z]/g, ''));
  if (!found) throw new Error(`There is no place called "${p}". Try one of: ${cities.map((c) => c.id).join(', ')}.`);
  return found;
}

const rad = Math.PI / 180;

/** Kilometers along the surface of the Earth. */
export function km(a, b) {
  const s1 = Math.sin(((b.lat - a.lat) * rad) / 2);
  const s2 = Math.sin(((b.lon - a.lon) * rad) / 2);
  const h = s1 * s1 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * s2 * s2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * How long a message takes to get from one place to another and back, in
 * milliseconds. Light in glass covers 200 km in a millisecond and cables do not
 * run straight, so real networks need about 1.6 ms for every 100 km of round
 * trip. docs/how-honest.md compares this with measured cities.
 */
export const roundTrip = (a, b) => (a === b ? 0.3 : 1 + 0.016 * km(a, b));

/** The way from somebody's home to the first real network. */
export const LAST_MILE = 6;

export function nearest(p, among = colos) {
  let best = among[0];
  for (const c of among) if (km(p, c) < km(p, best)) best = c;
  return best;
}

/** Points along the shortest way from a to b, for drawing. */
export function arc(a, b, steps = 32) {
  const v = (p) => {
    const c = Math.cos(p.lat * rad);
    return [c * Math.cos(p.lon * rad), c * Math.sin(p.lon * rad), Math.sin(p.lat * rad)];
  };
  const A = v(a);
  const B = v(b);
  const w = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])));
  if (w < 1e-6) return [[a.lon, a.lat], [b.lon, b.lat]];
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const s = Math.sin((1 - f) * w) / Math.sin(w);
    const t = Math.sin(f * w) / Math.sin(w);
    const [x, y, z] = [0, 1, 2].map((k) => s * A[k] + t * B[k]);
    out.push([Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad]);
  }
  return out;
}

/** Where the sun is overhead at a moment, in degrees. Good to about a degree. */
export function sun(ms) {
  const day = ms / 86400000 - 10957.5;
  const g = (357.529 + 0.98560028 * day) * rad;
  const l = (280.459 + 0.98564736 * day + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const lat = Math.asin(Math.sin(23.439 * rad) * Math.sin(l)) / rad;
  const ra = Math.atan2(Math.cos(23.439 * rad) * Math.sin(l), Math.cos(l)) / rad;
  const spin = (280.4606 + 360.9856473 * day) % 360;
  return { lat, lon: ((((ra - spin) % 360) + 540) % 360) - 180 };
}

/** Regions a Durable Object or a D1 database can be asked to live in, and the
 *  data center that stands for each one here. South America, Africa and the
 *  Middle East are accepted as hints, but objects are created nearby instead. */
export const REGIONS = {
  wnam: 'SJC', enam: 'IAD', sam: 'MIA', weur: 'FRA', eeur: 'WAW', apac: 'SIN', oc: 'SYD', afr: 'MAD', me: 'FRA',
};
export const HOMES = ['SJC', 'ORD', 'IAD', 'MIA', 'LHR', 'FRA', 'MAD', 'WAW', 'SIN', 'NRT', 'HKG', 'SYD', 'BOM'].map((id) => all.get(id));
