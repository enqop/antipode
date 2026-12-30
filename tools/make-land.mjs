// Makes assets/land.json: the outlines of the continents, as [longitude, latitude]
// pairs rounded to a tenth of a degree. Source: Natural Earth 1:110m, public
// domain, as packaged by world-atlas. Only needed again if the map should change.
//
//   npm i --no-save world-atlas topojson-client && node tools/make-land.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(process.argv[2] ? process.argv[2] + '/' : import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/land-110m.json')));
const { feature } = require('topojson-client');
const rings = [];
for (const f of feature(topo, topo.objects.land).features)
  for (const poly of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)
    for (const ring of poly) {
      const r = ring.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
      if (r.length > 5) rings.push(r);
    }
writeFileSync(new URL('../assets/land.json', import.meta.url), JSON.stringify(rings));
console.log(rings.length, 'outlines');
