// What Claude Code can do with this repository. The skills themselves are in
// .claude/skills, and a test makes sure that both know of each other.

export const skills = [
  { id: 'mentor', name: 'Understand something', gives: 'It lets you guess, runs it, and explains the difference. It knows all lessons, and where you are in them.', say: 'What is a Durable Object for? I already have a database.' },
  { id: 'architect', name: 'Decide something', gives: 'A recommendation with reasons, a drawing, the price at three sizes, and what breaks first.', say: 'I want to keep user sessions. KV, D1 or Durable Objects?' },
  { id: 'break-it', name: 'Find out how it breaks', gives: 'A few things that really happen, the worst first, and a proof for each that you can run again.', say: 'Here is my booking code. Find a way in which two people get the same seat.' },
  { id: 'in-my-code', name: 'See it in your own code', gives: 'The line, what it costs your visitors, the smallest change, and the same number afterwards.', say: 'Where does my Worker wait for things one after the other?' },
  { id: 'threat-model', name: 'Know what you protect', gives: 'One page, `THREATS.md`: what can happen, who stops it, where that is tested, and what you have decided to accept.', say: 'Read my settings and my code, and write THREATS.md with me.' },
  { id: 'ship', name: 'Put it online', gives: 'First the whole plan with every command, the price and the way back. Then it waits for your yes.', say: 'Put the Worker from the first lesson on my own account.' },
  { id: 'on-call', name: 'When it is on fire', gives: 'One thing to do and one thing to look at. First it stops hurting, then you understand it. Or practise with an invented night.', say: 'Let us practise. Something is broken, and you do not tell me what.' },
  { id: 'whats-new', name: 'Know what has changed', gives: 'Only what changes a decision, a line or a bill of yours. “Nothing” is a possible answer.', say: 'What is new at Cloudflare that matters for this project?' },
  { id: 'new-lesson', name: 'Teach your own team', gives: 'A new lesson for this simulator, for example about the night that nobody in your team wants to have again.', say: 'Our cache served private pages for an hour last week. Make a lesson out of it.' },
];

/** The same request in this repository, and with the plugin in a project of your own. */
export const spoken = (text, own) => (own ? text.replace(/^\//, '/antipode-lessons:') : text);

export const REPOSITORY = 'enqop/antipode';
