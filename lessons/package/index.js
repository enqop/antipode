const CHAT = '<script src="https://chat.example/bubble.js"></script>';

export default {
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === '/book' && request.method === 'POST') return page('<h1>Thank you!</h1><p>See you at the dome.</p>');
    if (pathname === '/book') return page(BOOK);
    return page('<h1>Quieto Observatory</h1><p>Do you have a question? Ask us in the corner.</p>');
  },
};

function page(html) {
  return new Response(`<!doctype html><title>Quieto</title>${html}${CHAT}`, {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

const BOOK = `<h1>Your night</h1>
<form method="post" action="/book">
  <input name="name" placeholder="Your name">
  <input name="card" placeholder="Card number">
  <button>Book</button>
</form>`;
