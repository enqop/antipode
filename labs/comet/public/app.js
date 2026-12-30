const $ = (id) => document.getElementById(id);
const post = (path, body) => fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

const show = (left) => {
  $('left').textContent = left;
  $('word').textContent = left === 1 ? 'seat left' : 'seats left';
};

// The number changes while you look at it. If the line breaks, wait a little longer each time.
let wait = 1000;
function listen() {
  const line = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/live`);
  line.onmessage = (e) => ((wait = 1000), show(JSON.parse(e.data).left));
  line.onclose = () => setTimeout(listen, (wait = Math.min(60_000, wait * 2)) * (0.5 + Math.random() / 2));
}

const evening = await (await fetch('/api/evening')).json();
show(evening.left);
listen();

// Turnstile looks at the visitor, and puts a token into the form.
const script = Object.assign(document.createElement('script'), { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true });
let widget;
script.onload = () => turnstile.ready(() => (widget = turnstile.render('#person', { sitekey: evening.sitekey })));
document.head.append(script);

// One wish has one name, also if the answer gets lost and you press the button again.
let id = crypto.randomUUID();
$('book').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  const button = e.target.querySelector('button');
  button.disabled = true;
  try {
    const r = await post('/api/book', { id, name: form.get('name'), email: form.get('email'), seats: Number(form.get('seats')), token: form.get('cf-turnstile-response') });
    const { say, code } = await r.json();
    $('say').textContent = code ? `${say} Your code: ${code}` : say;
    if (code) {
      id = crypto.randomUUID();
      e.target.reset();
    }
  } catch {
    $('say').textContent = 'No connection. Press the button again: you will not book twice.';
  }
  button.disabled = false;
  window.turnstile?.reset(widget); // A token is good for one question.
});

$('back').addEventListener('submit', async (e) => {
  e.preventDefault();
  const r = await post('/api/give-back', { code: new FormData(e.target).get('code').trim() });
  $('thanks').textContent = (await r.json()).say;
});

setInterval(() => (document.querySelector('header img').src = `/sky.svg?${Math.floor(Date.now() / 60_000)}`), 60_000);
