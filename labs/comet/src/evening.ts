import { DurableObject } from 'cloudflare:workers';

export const SEATS = 60;
export const MOST = 4; // for one booking
const KEEP = 30 * 24 * 3600 * 1000;

export type Wish = { id: string; name: string; email: string; seats: number };
export type Ticket = { code: string; name: string; seats: number };
type Row = Ticket & { email: string };

/**
 * One evening. For each name there is one of these in the whole world, and it does
 * one thing at a time. So nobody else has to think about two people who want the
 * last seat in the same second.
 */
export class Evening extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#table();
  }

  #table(): void {
    this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, email TEXT NOT NULL,
      seats INTEGER NOT NULL, at INTEGER NOT NULL, letter TEXT NOT NULL DEFAULT 'to write'
    )`);
  }

  left(): number {
    const { taken } = this.ctx.storage.sql.exec<{ taken: number }>('SELECT coalesce(sum(seats), 0) AS taken FROM bookings').one();
    return SEATS - taken;
  }

  /** The ticket for a wish that was granted before. */
  ticket(id: string): Ticket | null {
    return this.ctx.storage.sql.exec<Ticket>('SELECT code, name, seats FROM bookings WHERE id = ?', id).toArray()[0] ?? null;
  }

  async book({ id, name, email, seats }: Wish): Promise<Ticket | null> {
    // The same wish again, because the answer was lost on the way? Then the same ticket.
    const had = this.ticket(id);
    if (had) return had;

    // “Is there enough left?”, and not “is there anything left?”. Ask the family that stood on the stairs.
    if (this.left() < seats) return null;

    const code = crypto.randomUUID();
    this.ctx.storage.sql.exec('INSERT INTO bookings (id, code, name, email, seats, at) VALUES (?, ?, ?, ?, ?, ?)', id, code, name, email, seats, Date.now());
    // The letter is a line in the same table. It cannot get lost between here and the queue.
    await this.ctx.storage.setAlarm(Date.now());
    this.#tell();
    return { code, name, seats };
  }

  /** Somebody cannot come. Somebody else can. */
  giveBack(code: string): boolean {
    const { rowsWritten } = this.ctx.storage.sql.exec('DELETE FROM bookings WHERE code = ?', code);
    if (rowsWritten) this.#tell();
    return rowsWritten > 0;
  }

  /** For the person with the list at the door. */
  guests(): Row[] {
    return this.ctx.storage.sql.exec<Row>('SELECT code, name, email, seats FROM bookings ORDER BY name').toArray();
  }

  // -------------------------------------------------------------- letters ---

  /** Whom to write to. Nobody, if it is written already, or if the seats were given back. */
  letter(code: string): Row | null {
    return this.ctx.storage.sql.exec<Row>("SELECT code, name, email, seats FROM bookings WHERE code = ? AND letter != 'sent'", code).toArray()[0] ?? null;
  }

  sent(code: string): void {
    this.ctx.storage.sql.exec("UPDATE bookings SET letter = 'sent' WHERE code = ?", code);
  }

  /** If this fails, Cloudflare calls it again, a little later each time. */
  async alarm(): Promise<void> {
    const { sql } = this.ctx.storage;
    const waiting = sql.exec<{ code: string }>("SELECT code FROM bookings WHERE letter = 'to write' LIMIT 100").toArray();
    if (waiting.length) {
      await this.env.MAIL.sendBatch(waiting.map(({ code }) => ({ body: { code } })));
      for (const { code } of waiting) sql.exec("UPDATE bookings SET letter = 'in the queue' WHERE code = ? AND letter = 'to write'", code);
    }

    // After a month, nobody needs to know any more who was here. What is gone cannot be stolen.
    const { last } = sql.exec<{ last: number | null }>('SELECT max(at) AS last FROM bookings').one();
    if (last === null) return;
    if (Date.now() < last + KEEP) return this.ctx.storage.setAlarm(last + KEEP);
    await this.ctx.storage.deleteAll();
    this.#table(); // The object goes on living. There may be another comet.
  }

  // ------------------------------------------------------------- watching ---

  /** A line that stays open. While nobody speaks, this object sleeps, and costs nothing. */
  async fetch(): Promise<Response> {
    const { 0: browser, 1: here } = new WebSocketPair();
    this.ctx.acceptWebSocket(here);
    here.send(JSON.stringify({ left: this.left() }));
    return new Response(null, { status: 101, webSocket: browser });
  }

  webSocketMessage(): void {
    // They have nothing to tell us. But without this method, a message would be an error.
  }

  #tell(): void {
    const news = JSON.stringify({ left: this.left() });
    for (const line of this.ctx.getWebSockets()) {
      try {
        line.send(news);
      } catch {
        // It is gone. It will ask again when it is back.
      }
    }
  }
}
