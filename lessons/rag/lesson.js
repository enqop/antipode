import { embed } from '../../src/sim/services/ai.js';
import { count, ms, num, usd, sum } from '../kit.js';
import { NOTES } from './notes.js';

const filler = 'Mirror number seven was polished for the third time, and the log was signed by both engineers. ';
const handbook = NOTES.map((n) => n.text).join('\n') + `\n${filler.repeat(150)}`;
const seed = NOTES.map((n) => ({ id: n.id, values: embed(n.text, 1024), metadata: { text: n.text } }));
const schema = `CREATE TABLE notes (id TEXT, text TEXT);\nINSERT INTO notes VALUES ${NOTES.map((n) => `('${n.id}', '${n.text.replace(/'/g, "''")}')`).join(', ')};`;
const store = (more = []) => ({ kv: { PAGES: { handbook } }, d1: { notes: { schema, location: 'wnam' } }, vectors: { handbook: { dimensions: 1024, seed: [...seed, ...more] } } });

/** Eight real questions, and the note that a person would have looked for. */
const EXAM = [
  ['What should I wear?', 'jacket'], ['How do I get there without a car?', 'bus'], ['Is it expensive for my daughter?', 'tickets'],
  ['Can my grandmother come, who does not walk well?', 'wheelchair'], ['May I use my flashlight?', 'red'],
  ['How cold is it when there are no clouds?', 'jacket'], ['Does the dome open when there is a storm?', 'wind'], ['Who made this place?', 'mule'],
];
const text = (id) => NOTES.find((n) => n.id === id).text;
const exam = EXAM.map(([q, id], i) => ({ from: ['lima', 'lisbon', 'tokyo', 'berlin'][i % 4], name: q, at: i * 1500, browser: false, do: (v) => v.post('/ask', q, { tag: id }) }));
const read = (r) => sum(r.visits.flatMap((v) => v.spans.filter((s) => s.tokens).map((s) => s.tokens.prompt_tokens))) / r.visits.length;
const thousand = (r) => (r.bill.lines.find((l) => l.meter === 'ai.neurons').used / r.bill.times / 1000) * 0.011 * (1000 / r.visits.length);

/** Where the question lands on the map: close to what it is close to. */
const map = (question, found) => {
  const weight = found.map((f) => Math.max(f.score, 0.01) ** 3);
  const at = (k) => sum(found.map((f, i) => NOTES.find((n) => n.id === f.id)[k] * weight[i])) / sum(weight);
  const vectors = [...NOTES.map((n) => ({ x: n.x, y: n.y, text: n.id === 'clouds2' ? 'galaxies' : n.id, tone: found.some((f) => f.id === n.id) ? 'code' : 'near' })), { x: at('x') + 0.05, y: at('y') + 0.09, text: question, big: true }];
  return { vectors, links: found.filter((f) => f.score > 0.2).map((f) => [NOTES.length, NOTES.findIndex((n) => n.id === f.id), f.score]) };
};
const QUESTIONS = { wear: ['What should I wear?', 'wear'], car: ['How do I get there without a car?', 'car'], lamp: ['May I use my flashlight?', 'flashlight'], place: ['Who made this place?', 'made'] };

export default {
  id: 'rag',
  files: { 'src/index.js': 'search.js', 'wrangler.jsonc': 'wrangler.jsonc' },
  steps: [
    {
      title: 'Other words, same thing',
      text: `
The handbook of the observatory has 40 pages. In the last lesson it was too expensive to send all of it along with each question. So we want to find the right note first.

A visitor asks: “What should I wear?” In the handbook it says: “It is cold on the mountain at night. Bring a warm jacket.”

We search twice: once for the word, and once for the meaning.`,
      show: null,
      guess: {
        ask: 'What does the search for the word “wear” find?',
        options: ['The note about the jacket', 'Nothing', 'Every note about the night'],
        right: 1,
        why: 'Nothing. The word “wear” is not in the note. The search for the meaning finds it at once. **People ask in their own words, and a handbook answers in its own.** Look at the picture: every note is a point, and what is about the same thing lies close together.',
      },
      knobs: [{ id: 'q', label: 'The question', value: 'wear', options: Object.entries(QUESTIONS).map(([value, [label]]) => ({ value, label })) }],
      views: ['vectors', 'answers', 'journey'],
      scene: ({ k }) => {
        let found = [];
        const [question, word] = QUESTIONS[k.q];
        return { resources: store(), people: [{ from: 'lima', name: 'Lucía', browser: false, do: async (v) => void (found = (await v.post('/ask', { question, word })).json().meaning) }], collect: () => map(question, found) };
      },
      read: (r) => { const a = JSON.parse(r.visits[0].body); return [['By the word', a.word[0] ?? 'nothing'], ['By the meaning', a.meaning[0].text]]; },
      after: (r, k) => (k.q === 'car' ? 'The closest note is about parking, for somebody who has **no** car. The search knows that both are about getting there. It does not understand the little word “without”. That is why you take the best three notes, and not only the best one.' : null),
      more: { title: 'How can a program measure meaning?', text: 'A small [[model]] has read so much that it can turn each text into a list of 1,024 numbers, an [[embedding]]. You can think of it as a direction. Texts about the same thing point in almost the same direction. The number on the line says how close: 1 is the same, 0 is something entirely different.' },
    },
    {
      title: 'First search, then speak',
      text: `
Now both parts come together. This is called [[RAG]]: first find the notes, then let the model answer from them.

The first and the third part are there. In between, the Worker still takes the whole handbook. The question has already become a direction. Ask the index \`env.NOTES\` for the three closest notes:

\`await env.NOTES.query(direction, { topK: 3, returnMetadata: 'all' })\`

It returns \`{ matches }\`. In each match, the text of the note is in \`metadata.text\`.`,
      files: { 'src/index.js': 'worker.js' },
      open: ['src/index.js'], show: ['src/index.js', 'wrangler.jsonc'],
      goal: {
        say: 'At least seven of the eight questions get the right answer, and the model reads less than 200 tokens for each of them.',
        test: (r) => {
          const right = count(r.visits, (v) => v.body === text(v.tag) || text(v.tag).includes(v.body));
          const n = read(r);
          if (right < 5) return `Only ${right} of 8 answers are right. “${r.visits[0].who}” gets: “${r.visits[0].body}”`;
          return n < 200 ? right >= 7 || `${right} of 8 answers are right.` : `${right} of 8 answers are right, but for each of them, the model has to read ${num(n)} tokens.`;
        },
        met: 'The answers are as good as before, and the model reads a few lines instead of forty pages. It is also faster, because reading takes time.',
      },
      hints: [
        'Replace the line with `env.PAGES`. First: `const { matches } = await env.NOTES.query(direction, { topK: 3, returnMetadata: \'all\' });`',
        'Then make one text out of it: `const notes = matches.map((m) => m.metadata.text).join(\'\\n\');`',
      ],
      answer: { 'src/index.js': [["    // 2. Find the notes that fit. For now: all of them.\n    const notes = await env.PAGES.get('handbook');", "    // 2. Find the three notes that fit best.\n    const { matches } = await env.NOTES.query(direction, { topK: 3, returnMetadata: 'all' });\n    const notes = matches.map((m) => m.metadata.text).join('\\n');"]] },
      views: ['answers', 'journey', 'bill'],
      scene: () => ({ resources: store(), people: exam, month: { visits: 100_000 } }),
      read: (r) => [['Right answers', `${count(r.visits, (v) => v.body === text(v.tag))} of 8`], ['Tokens to read, each', num(read(r))], ['A thousand questions', usd(thousand(r))]],
    },
    {
      title: 'Set an exam',
      text: `
How many notes should the search bring? One, three, ten? You can argue about it for an hour. Or you can measure it.

Write down questions that people have really asked, and next to each of them the note that has the answer. That is an **exam** for your search. Ours has eight questions. It does not ask if the sentence is beautiful. It only asks: was the right note among those that were found?`,
      show: ['src/index.js'], locked: true,
      knobs: [{ id: 'k', label: 'Notes to bring', value: 1, options: [1, 2, 3, 5, 10].map((value) => ({ value, label: String(value) })), file: 'src/index.js', at: /(topK: )\d+/ }],
      goal: {
        say: 'The right note is among those found for all eight questions, with as few notes as possible.',
        test: (r, k) => {
          const hit = r.extra.hit;
          return hit < 8 ? `For ${8 - hit} of the eight questions, the right note is missing.` : k.k === 3 || 'All eight are found. Is it possible with fewer?';
        },
        met: 'Three. Not because somebody on the internet recommends three, but because your own questions say so. When the handbook changes, or the model, or the way you cut the notes, you run the exam again.',
      },
      because: 'Most answers that go wrong in such a system are not the fault of the model. The right note was never found. **So test the search first, by itself. It is cheap, and it needs no opinion.**',
      views: ['answers', 'bill', 'journey'],
      scene: ({ files }) => {
        const k = Number(/topK: (\d+)/.exec(files['src/index.js'])?.[1] ?? 3);
        const near = (q) => { const v = embed(q, 1024); return seed.map((n) => [n.id, sum(n.values.map((x, i) => x * v[i]))]).sort((a, b) => b[1] - a[1]).slice(0, k).map(([id]) => id); };
        return { resources: store(), people: exam, month: { visits: 100_000 }, collect: () => ({ hit: count(EXAM, ([q, id]) => near(q).includes(id)) }) };
      },
      read: (r) => [['Right note found', `${r.extra.hit} of 8`], ['A thousand questions', usd(thousand(r))]],
    },
    {
      title: 'The price has changed',
      text: `
From Monday, a ticket costs 9,000 pesos. Inés saves a new note, and the Worker puts it into the index.

A visitor asks for the price. When does the answer change? And what if Inés has saved the new note under a new name, and not in place of the old one?`,
      files: { 'src/index.js': 'save.js' },
      show: ['src/index.js'], locked: true,
      break: {
        claim: 'The new note is saved. From now on, the answer is right.',
        broken: (r) => !/9,000/.test(r.visits.at(-1).body),
        because: 'There are two reasons for an old answer. A new note can be found only after a few seconds [^vectorize.async]. And an index does not know that two notes contradict each other. If the old one is still there under another name, it is found too, and the model takes one of them. So give each note a fixed name, such as the address of its page, and **delete what is no longer true**.',
      },
      knobs: [
        { id: 'wait', label: 'The visitor asks after', value: 10, options: [{ value: 1, label: '1 second' }, { value: 10, label: '10 seconds' }] },
        { id: 'name', label: 'Saved as', value: 'tickets', options: [{ value: 'tickets', label: 'tickets, like the old one' }, { value: 'tickets-new', label: 'tickets-new' }] },
      ],
      views: ['answers', 'journey', 'lanes'],
      scene: ({ k }) => ({
        resources: store(),
        people: [
          { from: 'santiago', name: 'Inés', browser: false, do: (v) => v.fetch('/ask', { method: 'PUT', body: JSON.stringify({ id: k.name, text: 'From this Monday on, a ticket costs 9,000 pesos. Children under 12 pay nothing.' }) }) },
          { from: 'lisbon', name: 'Rui', at: 700 + k.wait * 1000, browser: false, do: (v) => v.post('/ask', 'What does a ticket cost?') },
        ],
      }),
      read: (r) => [['Rui asks what a ticket costs', r.visits.at(-1).body]],
    },
    {
      title: 'Not every question is a search',
      text: 'It is tempting to send everything through the same machine now. But for some questions there is something simpler, and it is always right. Where does the answer come from?',
      show: null,
      sort: {
        bins: [['meaning', 'Search by meaning'], ['sql', 'Ask the database'], ['send', 'Send it along each time'], ['code', 'A line of code']],
        items: [
          { say: '“Is it a problem that my son is afraid of the dark?”', best: 'meaning', why: { meaning: 'Nobody knows in which words it will be asked. The note about red light and families is close to it.', sql: 'Which column would you ask for “afraid”?', send: 'Possible, if all your notes fit on one page.', code: 'You cannot foresee every question.' } },
          { say: '“How many clear nights were there in June?”', best: 'sql', why: { sql: 'Something has to be counted. `SELECT COUNT(*)` is right each time.', meaning: 'It finds three nights that sound similar. It cannot count.', send: 'Models are bad at counting long lists.', code: 'The numbers are in the database. Let it count.' } },
          { say: 'The tone: friendly, short, no jokes about astrology', best: 'send', why: { send: 'This belongs to every answer. It is short, so it goes into the system message.', meaning: 'Then the tone would depend on whether the note was found.', sql: 'There is nothing to look up.', code: 'Code cannot make a sentence friendly.' } },
          { say: '“Is the dome open right now?”', best: 'code', also: { send: 'If the visitor chats with the guide anyway, put the current state into the message. Then it is always there.' }, why: { code: 'One value in KV, and `if (open)`. It costs nothing and is never wrong.', meaning: 'An old note says “the dome is open”. When was that?', sql: 'It works. But for one value, KV is closer.' } },
          { say: '“What was the talk about that explained why Pluto is not a planet?”', best: 'meaning', why: { meaning: 'A description without the title. This is exactly what it is good at.', sql: 'If the word Pluto is in the title, you are lucky.', send: '600 talks do not fit into a message.', code: 'No.' } },
        ],
      },
    },
  ],
  ends: {
    keep: 'Turn texts into directions, and similar things lie close together. So you find the right note even when the words are different. Send only a few notes to the model. Test the search with real questions. And delete what is no longer true.',
    use: ['Help pages, manuals, minutes and emails that people ask about in their own words.', '“More like this” for articles, pictures or products.', 'Sorting messages by topic.'],
    not: ['Counting, adding up and filtering by date. That is SQL.', 'Ten notes. Send all of them along, and save yourself the work.', 'Secrets of different customers in one index, without a filter.'],
    numbers: ['vectorize.price.queried', 'vectorize.price.stored', 'vectorize.async'],
    real: {
      title: 'On your own account',
      say: 'You can build it yourself, as in this lesson, and understand every part. Or you take AI Search, which does all of it for you: it reads your files or your website, cuts them into notes, keeps the index up to date and answers.',
      files: [['terminal', '# Build it yourself: bge-m3 gives lists of 1,024 numbers.\nnpx wrangler vectorize create handbook --dimensions=1024 --metric=cosine\n\n# Or let it be done: look at the commands of AI Search.\nnpx wrangler ai-search --help'], ['wrangler.jsonc', '"ai_search_namespaces": [{ "binding": "AI_SEARCH", "namespace": "default" }]'], ['src/index.js', '// AI Search in a Worker\nconst guide = env.AI_SEARCH.get(\'handbook\');\nconst answer = await guide.chatCompletions({\n  messages: [{ role: \'user\', content: question }],\n});']],
      after: 'Whichever you choose, write down eight real questions first. You will need the exam in both cases.',
    },
    connects: 'The guide answers well now. Word gets around, and one morning there is a bill on the table that nobody expected.',
    ask: '/in-my-code We have a folder with 300 help pages. Build the smallest search by meaning for it, and an exam with ten questions.',
  },
  recall: [
    { q: 'What is an embedding?', options: ['A summary of a text in a few of its own words', 'A list of numbers that says what a text is about', 'A text that is packed, so that it needs less space'], answer: 1, why: 'Texts about the same thing have similar numbers, even when they share no word.' },
    { q: 'The guide gives a wrong answer. Where do you look first?', options: ['If the model is large enough', 'If the search has found the right note', 'If the question was too short'], answer: 1, why: 'If the right note was not found, no model can answer from it.' },
    { q: '“How many visitors came in May?” What do you use?', options: ['Search by meaning', 'SQL', 'A larger model'], answer: 1, why: 'Counting is the work of a database.' },
  ],
};
