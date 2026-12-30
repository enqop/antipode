export default {
  async fetch(request, env) {
    const member = new URL(request.url).pathname.split('/').pop();

    const { results: pictures } = await env.DB
      .prepare('SELECT title, star FROM pictures WHERE member = ?')
      .bind(member).all();

    for (const picture of pictures) {
      const star = await env.DB
        .prepare('SELECT name FROM stars WHERE id = ?')
        .bind(picture.star).first();
      picture.star = star.name;
    }

    console.log('gallery done');
    return Response.json(pictures);
  },
};
