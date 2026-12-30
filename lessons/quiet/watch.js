const HOUR = 60 * 60 * 1000;

// Runs every quarter of an hour, and looks at the last hour.
export default {
  async scheduled(event, env) {
    const { results } = await env.DB.prepare(`
      SELECT ip AS who, COUNT(*) AS n
      FROM log
      WHERE at > ?
      GROUP BY ip
      HAVING n > 25
    `).bind(event.scheduledTime - HOUR).all();

    for (const { who, n } of results) {
      await env.MAIL.send({
        to: 'tomas@quieto.example', from: 'watch@quieto.example',
        subject: `${who}: ${n} in an hour`, text: 'Please have a look.',
      });
    }
  },
};
