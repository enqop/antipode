import { Client } from 'pg';

export default {
  async fetch(request, env, ctx) {
    const year = new URL(request.url).searchParams.get('year');

    const client = new Client({ connectionString: env.DATABASE_URL });
    await client.connect();

    const { rows } = await client.query(
      `SELECT visitor FROM comets WHERE year = $1`, [year]
    );

    ctx.waitUntil(client.end());
    return Response.json(rows);
  },
};
