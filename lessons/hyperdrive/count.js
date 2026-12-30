import { Client } from 'pg';

export default {
  async fetch(request, env) {
    const client = new Client({ connectionString: env.ARCHIVE.connectionString });
    await client.connect();
    // No client.end(): Hyperdrive keeps the real connection open for the next visitor.

    if (request.method === 'POST') {
      const { year, visitor } = await request.json();
      await client.query(`INSERT INTO comets VALUES ($1, $2)`, [year, visitor]);
      return new Response('added', { status: 201 });
    }

    const { rows } = await client.query(`SELECT count(*) AS n FROM comets`);
    return new Response(`${rows[0].n} comets`);
  },
};
