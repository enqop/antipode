// The numbers the simulation runs on.
//
// There are two kinds. Limits, prices and defaults are Cloudflare's own: they
// come from facts/facts.js, where each one has a page and a sentence behind it.
// The rest, below, is ours: how long things take when nobody publishes it.
// They are round, chosen to be plausible, and explained in docs/how-honest.md.

export const MODEL = {
  /** Finding a name when the resolver near you does not know it yet, beyond the trip itself. */
  dnsWork: 2,
  /** What a data center does before anything else runs: open the connection, read the request. */
  edgeWork: 0.5,
  /** Looking something up in the cache of the data center you are in. */
  cacheWork: 1,
  /** Processor time of a Worker that does almost nothing. */
  workerCpu: 1,
  /** Starting a Worker where it was not running. */
  coldStart: 5,
  /** Processor time of one turn of a loop: 20 nanoseconds. */
  loop: 0.00002,
  /** Processor time of hashing one megabyte. */
  hashPerMB: 4,
  /** A Worker that nobody calls for this long loses its memory. */
  isolateIdle: 60_000,

  /** Reading from KV where the value is already cached, and what the central store adds. */
  kvNear: 2,
  kvStore: 8,
  /** R2, beyond the trip to the bucket. */
  r2Work: 20,
  /** D1: any query, each row it looks at, each row it writes. */
  d1Query: 0.3,
  d1Row: 0.0005,
  d1Write: 0.4,
  /** How far behind a read replica usually is. */
  d1Lag: 400,
  /** Processor time a Durable Object needs to be handed a request. */
  objectWork: 1,
  /** How long a write takes to be safe on disks in other buildings. */
  objectSync: 8,
  /** Putting a message on a queue, and writing down a Workflow step. */
  queueWork: 5,
  stepWork: 10,

  /** Bandwidth of a visitor's connection and between data centers, in megabits a second. */
  homeMbps: 80,
  backboneMbps: 2000,

  /** Tokens a second of a small and of a large language model. */
  tokensPerSecond: 60,
};

/** Milliseconds to push a number of bytes through a connection. */
export const push = (size, mbps) => (size * 8) / (mbps * 1000);

/**
 * How long a download takes after the first byte: a connection starts slowly
 * and doubles what it sends every round trip, up to what the line can carry.
 */
export function download(size, rtt, mbps, fresh = true) {
  const first = fresh ? 14_600 : 146_000;
  if (size <= first) return push(size, mbps);
  const rounds = Math.ceil(Math.log2(size / first + 1)) - 1;
  const full = Math.ceil(Math.log2(Math.max(1, (mbps * 125 * rtt) / first)));
  return Math.min(rounds, Math.max(0, full)) * rtt + push(size, mbps);
}
