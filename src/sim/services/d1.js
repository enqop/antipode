// D1: a SQLite database in one place, with copies elsewhere if you want them.
//
// The one that takes writes is the primary. Queries wait for each other there,
// because a database runs one at a time. Replicas get every write a moment later.
// A bookmark is a position in the list of writes: "show me nothing older than this".

import { MODEL } from '../numbers.js';
import { place, REGIONS, nearest, HOMES } from '../geo.js';
import { statements, told } from '../sqlite.js';

const REPLICAS = { ENAM: 'IAD', WNAM: 'SJC', WEUR: 'FRA', EEUR: 'WAW', APAC: 'SIN', OC: 'SYD' };

export class D1 {
  constructor(planet, name, { location, replicas = false, lag = MODEL.d1Lag, schema = '' } = {}) {
    this.planet = planet;
    this.name = name;
    this.home = location ? place(REGIONS[location] ?? location) : nearest(planet.home, HOMES);
    this.lag = lag;
    this.primary = this.#copy(this.home, true);
    /** Every write so far: what it said and when it happened. */
    this.log = [];
    if (schema) this.primary.db.script(schema);
    this.replicas = replicas
      ? Object.values(REPLICAS).map(place).filter((p) => p !== this.home).map((p) => {
          const copy = this.#copy(p, false);
          if (schema) copy.db.script(schema);
          return copy;
        })
      : [];
  }

  #copy(at, primary) {
    return { at, primary, db: this.planet.openDatabase(), applied: 0, free: 0 };
  }

  /** Let a replica catch up with the writes that have reached it by now. */
  #catchUp(copy, need = 0) {
    while (copy.applied < this.log.length) {
      const w = this.log[copy.applied];
      if (w.at + this.lag > this.planet.now && copy.applied >= need) break;
      copy.db.run(w.sql, w.params);
      copy.applied++;
    }
  }

  async #run(list, session) {
    const { planet } = this;
    const inv = planet.clock.owner;
    const writes = list.some((s) => /^\s*(insert|update|delete|replace|create|drop|alter)/i.test(s.sql));
    const copies = [this.primary, ...this.replicas];
    // Without a session every query goes to the primary. That is the default on Cloudflare too.
    const copy = writes || !session || session.first === 'first-primary' && !session.used
      ? this.primary
      : copies.reduce((a, b) => (nearest(inv.at, [a.at, b.at]) === b.at ? b : a));
    const label = list.length === 1 ? list[0].sql.replace(/\s+/g, ' ').trim() : `${list.length} statements in one batch`;

    return inv.trip('d1', `D1 ${label}`, copy.at, async (span) => {
      if (!copy.primary) {
        // A bookmark from the future: the replica waits until it has caught up.
        const need = session?.mark ?? 0;
        if (need > copy.applied && this.log[need - 1]) {
          const ready = this.log[need - 1].at + this.lag;
          if (ready > planet.now) await planet.sleep(ready - planet.now);
        }
        this.#catchUp(copy, need);
      }
      const start = Math.max(planet.now, copy.free);
      const results = [];
      let read = 0;
      let written = 0;
      let ms = 0;
      const together = list.length > 1;
      const before = this.log.length;
      if (together) copy.db.run('savepoint batch');
      for (const s of list) {
        let r;
        try {
          r = copy.db.run(s.sql, s.params);
        } catch (e) {
          if (together) {
            // A batch is one thing: all of it happens, or none of it.
            copy.db.run('rollback to batch');
            copy.db.run('release batch');
            this.log.length = before;
          }
          throw Object.assign(new Error(/^D1_/.test(e.message) ? e.message : `D1_ERROR: ${told(e)}`), { cause: e, line: list.indexOf(s) });
        }
        if (/^\s*(insert|update|delete|replace|create|drop|alter)/i.test(s.sql)) this.log.push({ sql: s.sql, params: s.params, at: start });
        const took = MODEL.d1Query + r.read * MODEL.d1Row + (r.written ? MODEL.d1Write + r.written * 0.01 : 0);
        read += r.read;
        written += r.written;
        ms += took;
        results.push({
          success: true,
          results: r.rows.map(lists),
          columns: r.columns,
          meta: {
            served_by: 'v3-prod', served_by_region: region(copy.at), served_by_colo: copy.at.id, served_by_primary: copy.primary,
            duration: +took.toFixed(4), changes: r.changes, last_row_id: r.lastId, changed_db: r.written > 0,
            size_after: copy.db.size, rows_read: r.read, rows_written: r.written,
          },
        });
        (span.queries ??= []).push({ sql: s.sql.replace(/\s+/g, ' ').trim(), plan: r.plan, read: r.read, returned: r.rows.length, written: r.written });
      }
      if (together) copy.db.run('release batch');
      planet.meter('d1.read', read);
      planet.meter('d1.written', written);
      copy.free = start + ms;
      span.waited = start - planet.now;
      span.read = read;
      span.written = written;
      span.note = `${read.toLocaleString('en')} ${read === 1 ? 'row' : 'rows'} read${written ? `, ${written.toLocaleString('en')} written` : ''}${copy.primary ? '' : ', from the replica'}`;
      await planet.sleep(copy.free - planet.now);
      if (session) {
        session.used = true;
        session.mark = Math.max(session.mark ?? 0, copy.primary ? this.log.length : copy.applied);
      }
      return results;
    }, { store: this.name, write: writes });
  }

  binding(session) {
    const d1 = this;
    const run = (list) => d1.#run(list, session);
    const statement = (sql, params = []) => ({
      sql, params,
      bind: (...p) => statement(sql, p),
      async all() {
        const { columns, ...r } = (await run([{ sql, params }]))[0];
        return r;
      },
      async run() {
        return this.all();
      },
      async first(column) {
        const row = (await run([{ sql, params }]))[0].results[0] ?? null;
        if (!column || !row) return row;
        if (!(column in row)) throw new Error(`D1_COLUMN_NOTFOUND: Column not found (${column})`);
        return row[column];
      },
      async raw({ columnNames = false } = {}) {
        const r = (await run([{ sql, params }]))[0];
        const rows = r.results.map((row) => r.columns.map((c) => row[c]));
        return columnNames ? [r.columns, ...rows] : rows;
      },
    });
    const api = {
      prepare: (sql) => statement(sql),
      batch: async (list) => (await run(list)).map(({ columns, ...r }) => r),
    };
    if (session) return { ...api, getBookmark: () => (session.mark == null ? null : mark(session.mark)) };
    return {
      ...api,
      exec: async (sql) => {
        // One statement on each line. A statement over two lines is two broken ones.
        const lines = sql.trim().split('\n').filter((l) => statements(l).length);
        try {
          const r = await run(lines.map((s) => ({ sql: s, params: [] })));
          return { count: lines.length, duration: r.reduce((n, x) => n + x.meta.duration, 0) };
        } catch (e) {
          throw new Error(`D1_EXEC_ERROR: Error in line ${(e.line ?? 0) + 1}: ${lines[e.line ?? 0]}: ${e.message.replace(/^D1_ERROR: /, '')}`);
        }
      },
      withSession: (from = 'first-unconstrained') =>
        d1.binding({ first: from, used: false, mark: from.startsWith('first-') ? null : Number.parseInt(from.split('-')[0], 16) }),
    };
  }
}

/** Bytes come back as a list of numbers. */
const lists = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Uint8Array ? [...v] : v]));

const mark = (n) => `${n.toString(16).padStart(8, '0')}-00000000-00000000-quieto`;
const region = (at) => Object.entries(REPLICAS).find(([, id]) => id === at.id)?.[0]
  ?? (at.lon < -100 ? 'WNAM' : at.lon < -30 ? 'ENAM' : at.lon < 15 ? 'WEUR' : at.lon < 50 ? 'EEUR' : at.lat < -10 ? 'OC' : 'APAC');
