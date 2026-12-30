// What Lucía sees: each letter, and below it the answer that the helper has prepared.
export function page(letters) {
  const list = letters.map((l) => `
    <h2>${safe(l.sender)}</h2>
    <p>${safe(l.text)}</p>
    ${l.photo ? `<img src="/photos/${safe(l.photo)}" alt="A photo">` : ''}
    <h3>Suggested answer</h3>
    <p>${markdown(l.answer)}</p>
    <button>Send</button>`);

  return new Response(`<title>Letters</title>${list.join('')}`, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
    },
  });
}

/** Nobody can bring their own tags. */
const safe = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The helper writes Markdown. A picture looks like this: ![a comet](https://…) */
const markdown = (text) => safe(text).replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">');
