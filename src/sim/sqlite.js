// A real SQLite, the same database D1 and Durable Objects are built on, plus an
// answer to the question the bill depends on: how many rows did it look at?

import { fact } from '../../facts/facts.js';
import make from '../../vendor/sqlite.js';
import { tokenize } from './code.js';

let compiled;

/** Where the WebAssembly comes from. Node reads the file, a page fetches it. */
async function wasm() {
  const url = new URL('../../vendor/sqlite.wasm', import.meta.url);
  if (url.protocol === 'file:') {
    const { readFile } = await import('node:fs/promises');
    return WebAssembly.compile(await readFile(url));
  }
  return WebAssembly.compile(await (await fetch(url)).arrayBuffer());
}

/** Get it now, for a place that has no network later. After a failure, the next one tries again. */
export const warm = () => (compiled ??= wasm().catch((e) => {
  compiled = undefined;
  throw e;
}));

/** A SQLite that lives in simulated time. */
export async function sqlite(Date, dice) {
  const module = await warm();
  const crypto = { getRandomValues: (a) => a.fill(0).map(() => Math.floor(dice() * 256)) };
  const SQL = await make(Date, crypto)({
    instantiateWasm(imports, done) {
      WebAssembly.instantiate(module, imports).then((i) => done(i, module));
      return {};
    },
  });
  return () => new Database(SQL);
}

/** How many values one question can have. */
const PARAMETERS = fact('d1.parameters').v;
/** Cloudflare's own words. In D1, the way to do several things as one is env.DB.batch(). */
const NO_TRANSACTION = "To execute a transaction, please use the state.storage.transaction() or state.storage.transactionSync() APIs instead of the SQL BEGIN TRANSACTION or SAVEPOINT statements. The JavaScript API is safer because it will automatically roll back on exceptions, and because it interacts correctly with Durable Objects' automatic atomic write coalescing.";

class Database {
  #db;
  #seen = 0;
  constructor(SQL) {
    this.#db = new SQL.Database();
    // Called by SQLite for every row it visits. See `count` below.
    this.#db.create_function('row_seen', () => (this.#seen++, 1));
  }

  /** Several statements at once, without parameters. */
  script(sql) {
    let n = 0;
    for (const s of statements(sql)) (this.run(s), n++);
    return n;
  }

  /** The same, for a question that comes from a Worker. There, two things are not allowed. */
  ask(sql, params = []) {
    if (/^(?:\s|--.*\n|\/\*[\s\S]*?\*\/)*(begin|commit|end|rollback|savepoint|release)\b/i.test(sql)) throw Object.assign(new Error(NO_TRANSACTION), { plain: true });
    if (wants(sql) > PARAMETERS) {
      // The place of the first one that is too many.
      let at = 0;
      let n = 0;
      for (const t of words(sql)) {
        if (t.type !== 'string' && t.type !== 'comment' && t.text.startsWith('?') && ++n > PARAMETERS) break;
        at += new TextEncoder().encode(t.text).length;
      }
      throw new Error(`too many SQL variables at offset ${at}`);
    }
    return this.run(sql, params);
  }

  /** One statement. Returns its rows and what they cost. */
  run(sql, params = []) {
    if (wants(sql) !== params.length) throw Object.assign(new Error('Wrong number of parameter bindings for SQL query.'), { plain: true });
    const kind = /^\s*(?:--.*\n\s*)*(\w+)/.exec(sql)?.[1].toLowerCase();
    const steps = kind === 'explain' || kind === 'pragma' ? [] : this.plan(sql, params);
    const simple = steps.filter((s) => s.table).length === 1 && !/\b(union|intersect|except|with|join)\b/i.test(sql);
    const counted = simple ? count(sql) : null;

    this.#seen = 0;
    let stmt;
    try {
      stmt = this.#db.prepare(counted ?? sql);
    } catch (e) {
      throw where(e, sql);
    }
    const rows = [];
    let columns = [];
    try {
      if (params.length) stmt.bind(params.map(value));
      columns = stmt.getColumnNames();
      while (stmt.step()) rows.push(Object.fromEntries(columns.map((c, i) => [c, stmt.get()[i]])));
    } catch (e) {
      throw this.#explain(e);
    } finally {
      stmt.free();
    }

    const writes = ['insert', 'update', 'delete', 'replace'].includes(kind);
    const changes = writes ? this.#db.getRowsModified() : 0;
    const table = writes ? /\b(?:into|update|from)\s+["`[]?(\w+)/i.exec(sql)?.[1] : null;
    return {
      rows,
      columns,
      read: counted ? this.#seen : this.#guess(steps),
      changes,
      // Every index on the table is one more row to write.
      written: changes * (1 + (table ? this.#one(`select count(*) from sqlite_master where type = 'index' and lower(tbl_name) = lower('${table}')`) : 0)),
      lastId: kind === 'insert' || kind === 'replace' ? this.#one('select last_insert_rowid()') : 0,
      plan: steps,
    };
  }

  /** SQLite's name for a broken promise, as D1 shows it. */
  #explain(e) {
    const m = /^(UNIQUE|NOT NULL|CHECK|FOREIGN KEY) constraint failed(?:: (.*))?/.exec(e.message);
    if (!m) return e;
    let kind = { UNIQUE: 'UNIQUE', 'NOT NULL': 'NOTNULL', CHECK: 'CHECK', 'FOREIGN KEY': 'FOREIGNKEY' }[m[1]];
    if (kind === 'UNIQUE') {
      const [table] = m[2].split('.');
      const keys = this.#db.exec(`select name from pragma_table_info('${table}') where pk > 0`)[0]?.values.flat() ?? [];
      if (m[2].split(', ').map((x) => x.split('.')[1]).sort().join() === keys.sort().join()) kind = 'PRIMARYKEY';
    }
    return Object.assign(e, { code: `SQLITE_CONSTRAINT (extended: SQLITE_CONSTRAINT_${kind})` });
  }

  #one(sql) {
    return this.#db.exec(sql)[0]?.values[0]?.[0] ?? 0;
  }

  /** How SQLite intends to answer: which tables, and by looking through all of
   *  the table (scan) or by jumping to the right place with an index (search). */
  plan(sql, params = []) {
    let stmt;
    try {
      stmt = this.#db.prepare(`explain query plan ${sql}`);
      if (params.length) stmt.bind(params.map(value));
      const out = [];
      while (stmt.step()) {
        const text = stmt.get()[3];
        const m = /^(SCAN|SEARCH) (\w+)(?: AS \w+)?(?: USING (?:COVERING )?(?:INDEX (\w+)|(INTEGER PRIMARY KEY)))?/.exec(text);
        out.push(m ? { text, how: m[1].toLowerCase(), table: m[2], index: m[3] ?? (m[4] ? 'primary key' : null) } : { text });
      }
      return out;
    } catch {
      return [];
    } finally {
      stmt?.free();
    }
  }

  /** For queries over several tables: nested loops, each step multiplied by the ones around it. */
  #guess(steps) {
    let around = 1;
    let total = 0;
    for (const s of steps) {
      if (!s.table) continue;
      let n = 1;
      try {
        const all = this.#one(`select count(*) from "${s.table}"`);
        if (s.how === 'scan') n = all;
        else if (s.index !== 'primary key' && !/^sqlite_autoindex/.test(s.index ?? '')) {
          const column = /\((\w+)[=<>]/.exec(s.text)?.[1];
          n = Math.max(1, all / Math.max(1, column ? this.#one(`select count(distinct "${column}") from "${s.table}"`) : 1));
        }
      } catch {
        n = 1;
      }
      around *= n;
      total += around;
    }
    return Math.round(total);
  }

  get size() {
    return this.#one('select page_count * page_size from pragma_page_count(), pragma_page_size()');
  }
  tables() {
    return this.#db.exec("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'")[0]?.values.flat() ?? [];
  }
  close() {
    this.#db.close();
  }
}

/** The code behind the words, at the end of every message. */
export const told = (e) => (e.plain || /^D1_/.test(e.message) ? e.message : `${e.message}: ${e.code ?? 'SQLITE_ERROR'}`);

/** Where in the question does it stop to make sense? */
function where(e, sql) {
  const word = /^near "([\s\S]+)": syntax error$/.exec(e.message)?.[1] ?? /^no such column: (?:\w+\.)?(\w+)/.exec(e.message)?.[1];
  const at = word ? sql.indexOf(word) : -1;
  if (at >= 0) e.message += ` at offset ${new TextEncoder().encode(sql.slice(0, at)).length}`;
  return e;
}

/** How many values does this question wait for? */
const waiting = new Map();
function wants(sql) {
  if (!sql.includes('?')) return 0;
  if (!waiting.has(sql)) {
    const text = words(sql).filter((t) => t.type !== 'string' && t.type !== 'comment').map((t) => t.text).join('');
    let n = 0;
    for (const [, number] of text.matchAll(/\?(\d+)?/g)) n = Math.max(n, number ? Number(number) : n + 1);
    if (waiting.size > 500) waiting.clear();
    waiting.set(sql, n);
  }
  return waiting.get(sql);
}

const value = (v) => {
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v instanceof ArrayBuffer) return new Uint8Array(v);
  if (v === undefined || (typeof v === 'object' && v !== null && !ArrayBuffer.isView(v)) || typeof v === 'function') {
    throw new TypeError(`D1_TYPE_ERROR: Type '${typeof v}' not supported for value '${v}'`);
  }
  return v;
};

/** Cut a script into statements at the semicolons that are not inside a text. */
export function statements(sql) {
  const out = [];
  let text = '';
  let deep = 0;
  for (const t of words(sql)) {
    if (/^begin$/i.test(t.text) && /create\s+trigger/i.test(text)) deep++;
    if (/^end$/i.test(t.text) && deep) deep--;
    if (t.text === ';' && !deep) {
      if (says(text)) out.push(text.trim());
      text = '';
    } else text += t.text;
  }
  if (says(text)) out.push(text.trim());
  return out;
}
const says = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').trim() !== '';

/** The JavaScript tokenizer reads SQL too, once its comments look like ours. */
const words = (sql) => tokenize(sql.replace(/--([^\n]*)/g, (_, c) => `/*${c.replace(/\*\//g, '')}*/`));

/**
 * The same query, asking SQLite to report every row it visits:
 *   SELECT … FROM stars WHERE mag < 1
 *   SELECT … FROM stars WHERE row_seen() AND (mag < 1)
 */
function count(sql) {
  const T = words(sql);
  let depth = 0;
  let from = -1;
  let where = -1;
  let end = T.length;
  for (let i = 0; i < T.length; i++) {
    const w = T[i].text.toLowerCase();
    if (w === '(') depth++;
    else if (w === ')') depth--;
    if (depth) continue;
    if (w === 'from' || w === 'update') from = i;
    else if (w === 'where' && from >= 0) where = i;
    else if (from >= 0 && ['group', 'order', 'limit', 'having', 'window', 'returning', ';'].includes(w)) {
      end = i;
      break;
    }
  }
  if (from < 0) return null;
  const join = (a, b) => T.slice(a, b).map((t) => t.text).join('');
  return where >= 0
    ? `${join(0, where)}WHERE row_seen() AND (${join(where + 1, end)}) ${join(end)}`
    : `${join(0, end)} WHERE row_seen() ${join(end)}`;
}
