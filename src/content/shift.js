// The night shift. Somebody calls and says what they see, and nobody says which product it is about. First find
// the cause, then repair it. Each call uses a step of a lesson: its files, its scene and its goal.
//
//   from     lesson/step
//   says     what the caller says, in their own words
//   desk     what else you know. No product and no cause, only what somebody could see
//   causes   one of them is right. Each has a reason, and the wrong ones say how it would look
//   before   the files that can be read before the cause is found, if not all of them
//   views    where the evidence is, the best one first

export const calls = [
  {
    id: 'name', at: '21:04', who: 'Ana, from Lisbon', from: 'isolates/2', title: 'Who is Leo?',
    says: 'I have opened your page, and it says “Hello Leo”. My name is Ana. Is he now reading my name?',
    desk: 'Four people from Lisbon have opened the page within a second. When Tomás tries it alone, it always works.',
    causes: [
      { say: 'A cache has kept the page of Leo and given it to everybody', why: 'A very good suspect, because it looks the same from outside. But then all of them would wait for only a few milliseconds, and the header would say HIT. Here the program has worked for each of them.' },
      { say: 'The program keeps the name in a place that all visitors share', good: true, why: 'The clue was “when he tries it alone, it always works”. Mistakes that need two people at the same time are nearly always about something shared.' },
      { say: 'Ana has got the cookie of Leo', why: 'There is no cookie in this program. The name stands in the address, and Ana’s address was right.' },
      { say: 'The four visits have reached the server in the wrong order', why: 'The order does not matter. Each question has its own answer, and they cannot be mixed up on the way.' },
    ],
    views: ['answers', 'journey', 'logs'],
  },
  {
    id: 'half', at: '21:38', who: 'Kenji, from Tokyo', from: 'r2/2', title: 'One picture is broken',
    says: 'Greta has sent me a link to a picture. With her link there is an error page. With mine, everything is fine.',
    desk: 'Greta’s link ends in `carina-99.fits`. There is no picture with this number. There never was one.',
    causes: [
      { say: 'The picture is too large, and the program runs out of memory', why: 'Then it would be the large pictures that fail. The other one is just as large, and it arrives.' },
      { say: 'The store for the pictures is down', why: 'Then Kenji would not see his picture either. It comes from the same place.' },
      { say: 'The program does not expect that something is missing', good: true, why: 'The store has answered correctly: “I do not have that.” The program has gone on as if there were a picture. A visitor should read “not found”, and not that something is broken.' },
      { say: 'Greta has no permission for this picture', why: 'All pictures are public. And a missing permission has an answer of its own, 403, and not 500.' },
    ],
    views: ['logs', 'journey'],
  },
  {
    id: 'slow', at: '22:10', who: 'Tomás, at the desk', from: 'cpu/1', title: 'Three quick friends',
    says: 'The page for tonight takes more than half a second. I have asked all three services on their own, and each of them is quick.',
    desk: 'The page needs the weather, the moon and the comets. Each comes from another service. The processor has worked for one millisecond.',
    causes: [
      { say: 'The program calculates for too long', why: 'The processor worked for one millisecond. The rest is waiting.' },
      { say: 'The program asks for the next thing only when the last one has come', good: true, why: 'Look at the bars: they stand like stairs. No step needs the one before it, so they could all begin at once.' },
      { say: 'The visitor is too far away', why: 'The way from the visitor to the program is the short part in the journey. The long part lies behind it.' },
      { say: 'One of the services is slow', why: 'None of the three bars is long. There are only three of them, one after the other.' },
    ],
    views: ['journey', 'logs', 'planet'],
  },
  {
    id: 'bill', at: '22:41', who: 'The director', from: 'd1/2', title: 'An expensive search',
    says: 'There is a line of $580 on the bill, for the search. We have the same number of visitors as always. What have you done?',
    desk: 'Nobody has touched the program. But last week, the list of stars was replaced by the full catalog: 200,000 stars, and before that there were 200.',
    causes: [
      { say: 'To find one star, the database reads the whole list', good: true, why: 'And the list has become a thousand times longer. Nothing was wrong with this last week. It was just too small to be seen.' },
      { say: 'Somebody attacks the search', why: 'Then there would be more visitors, and there are not. The number of questions is the same. Each of them has become more expensive.' },
      { say: 'The full catalog needs more space, and that costs more', why: 'Space is cheap: 200,000 stars fit into a few megabytes. That is not even a cent.' },
      { say: 'The answers are too large', why: 'Each answer is one star, as before.' },
    ],
    before: ['src/index.js'], views: ['bill', 'rows', 'journey'],
  },
  {
    id: 'far', at: '23:15', who: 'Priya, from Mumbai', from: 'placement/2', title: 'Fast for them, slow for us',
    says: 'The page with the program is quick for my sister in New York. For me it takes ages, and I have a better line than she has.',
    desk: 'The program runs in the city of each visitor. It has only one database, and that is near Washington. The page asks five things, and each one needs the answer to the one before.',
    causes: [
      { say: 'The program and its database are far apart, and they talk several times', good: true, why: 'Being near to Priya does not help the program if it has to cross the ocean for every question. One of the two has to come closer to the other, or they have to talk less.' },
      { say: 'The database reads too many rows', why: 'Then it would be slow for her sister as well.' },
      { say: 'There is no copy of the page in Mumbai', why: 'It is made fresh for everybody, in New York too. So this is not what makes the difference between the two.' },
      { say: 'The data center in Mumbai is overloaded', why: 'Then the wait would lie in Mumbai. In the journey, the time is lost on the ocean, and it is lost five times.' },
    ],
    before: ['src/index.js'], views: ['journey', 'planet'],
  },
  {
    id: 'wind', at: '23:50', who: 'Inés, at the dome', from: 'stale/3', title: '“But it says open”',
    says: 'I have closed the dome because of the wind, and I have changed the page at once. People are still coming up the road. They all show me their phones, and there it says “open”.',
    desk: 'The server on the mountain has said “closed” from the first second on. Very few visitors ask it at all.',
    causes: [
      { say: 'Inés has forgotten to save the page', why: 'The server says “closed” to everybody who asks it. The others ask somebody else.' },
      { say: 'Caches still hand out the page from before', good: true, why: 'They were told that it stays true for 15 minutes, so they do not ask. You can make this time shorter, or tell them that something has changed. Both have a price.' },
      { say: 'The visitors have to clear their browsers', why: 'The browsers may not keep this page. And you cannot ask everybody on a mountain road to do something.' },
      { say: 'The new version is not in all cities yet', why: 'Nothing was deployed. Only a page on the server has changed.' },
    ],
    views: ['answers', 'planet'],
  },
  {
    id: 'mails', at: '00:20', who: 'Ana, again', from: 'queues/2', title: 'Four times the same mail',
    says: 'I have sent you one picture, and I have four mails that say thank you. Very kind. But is everything all right?',
    desk: 'Six people have sent a picture, and Omar has sent a PDF. The mails are written by a program that works through a list in the background.',
    causes: [
      { say: 'Ana has pressed the button four times', why: 'Only one picture has arrived from her. It was worked on four times.' },
      { say: 'The mail service sends everything several times', why: 'It has sent what it was given. The program has asked it four times.' },
      { say: 'One bad item makes the whole pile come back, also what was done', good: true, why: 'The PDF of Omar breaks the program in the middle. Nobody has written down what was finished, so everything begins again. The good ones pay for the bad one.' },
      { say: 'Two programs work through the same list', why: 'Then it would be two mails for everybody, and not four for some.' },
    ],
    views: ['lanes', 'logs'],
  },
  {
    id: 'lost', at: '01:05', who: 'Greta, from Berlin', from: 'replicas/3', title: 'My comment is gone',
    says: 'I write a comment and press “send”. It says “thank you”, and my comment is not there. A little later it is there after all. I have written it three times now.',
    desk: 'There are copies of the database in many places, so that everybody can read quickly. Changes go to the main one, near Washington.',
    causes: [
      { say: 'The comment got lost, and somebody has saved it later', why: 'It was never lost. It was in the main database from the first moment on.' },
      { say: 'The browser shows an old page', why: 'It has asked again, and it has got a fresh answer. The answer itself was behind.' },
      { say: 'Comments are checked first', why: 'Nobody does that here. Look at the lanes: the time passes while something travels.' },
      { say: 'Greta reads from a copy that has not heard of her comment yet', good: true, why: 'A copy is always a little behind. For the words of others, nobody notices. For your own words, everybody does. She has to bring something with her that says how far she has already read.' },
    ],
    views: ['lanes', 'planet', 'logs'],
  },
  {
    id: 'faithful', at: '01:44', who: 'Priya, once more', from: 'observe/2', title: 'Punished for being faithful',
    says: 'My gallery takes nine seconds. Rui says that his is quick, but he has two pictures, and I have dozens. Do you not like people who take part?',
    desk: 'The database says that each question took less than a millisecond.',
    causes: [
      { say: 'The pictures are too large', why: 'The pictures are not part of this answer. It is only a list with their names.' },
      { say: 'The database reads the whole list', why: 'Then a single question would be slow. Every one of them is quick. Count them.' },
      { say: 'The program asks one more question for each picture', good: true, why: 'Two pictures, three questions. Forty-four pictures, forty-five questions. Each one is quick, and each one has to travel. The clue was that it grows with the number of pictures.' },
      { say: 'Priya lives too far away', why: 'That makes it worse, but it does not explain it. With one question, the same distance would cost her a fifth of a second.' },
    ],
    views: ['journey', 'spread'],
  },
  {
    id: 'apostrophe', at: '02:30', who: 'Bruno, from Lima', from: 'd1/4', title: 'O’Hara’s Star',
    says: 'I am looking for O’Hara’s Star, and your search breaks. Every other star works.',
    desk: 'A minute later, somebody has searched for something that was not a star, and the answer was unusually long.',
    causes: [
      { say: 'The star is not in the catalog', why: 'Then the answer would be an empty list, and not an error.' },
      { say: 'What visitors type becomes a part of the instruction for the database', good: true, why: 'An apostrophe ends the name, and the rest is read as an instruction. For Bruno that is an error. The other one has done it on purpose. **This was the most important call of the night, and it did not sound like it.**' },
      { say: 'The apostrophe is not allowed in an address', why: 'It is, and the browser packs it correctly. It arrives at the program as Bruno has typed it.' },
      { say: 'The database is overloaded', why: 'Everybody else gets an answer in the same second.' },
    ],
    views: ['logs', 'journey'],
  },
  {
    id: 'number', at: '03:12', who: 'Carla, very friendly', from: 'owner/1', title: 'A typing mistake',
    says: 'I have mistyped the number of my ticket, and now I see the name and the address of somebody else. I have closed it at once. I thought you should know.',
    desk: 'Carla was logged in, with her own password. The firewall has not reported anything tonight.',
    causes: [
      { say: 'Somebody has stolen the password of Carla', why: 'It was Carla herself. She has only typed another number.' },
      { say: 'The firewall is switched off', why: 'It is on. A logged-in member asks for a ticket, and that is what the page is for. A firewall cannot know whose ticket it is.' },
      { say: 'The numbers of the tickets are too easy to guess', why: 'Random numbers would make it harder to find this. They would not make it right. A link that somebody forwards still opens the ticket.' },
      { say: 'The program asks who you are, and not if this is yours', good: true, why: 'Those are two questions, and the second one is easy to forget, because nothing looks broken without it. Carla has called. **Somebody else would have tried the next number.**' },
    ],
    views: ['answers', 'notebook', 'gates'],
  },
  {
    id: 'dark', at: '04:26', who: 'Rui, from Lisbon', from: 'failover/1', title: 'The power is out',
    says: 'Your page hangs forever, and then there is “error code: 522” in the middle of a sentence. I only wanted to know what is on tonight.',
    desk: 'There is no power on the mountain. The program for tonight is not kept there. Only one small thing on the page comes from the mountain: how calm the air is.',
    causes: [
      { say: 'The program for tonight is lost', why: 'It is still there, and it is on the page. You only have to wait for it, for no good reason.' },
      { say: 'Cloudflare cannot reach the page', why: 'The page itself answers. It waits for something else.' },
      { say: 'The page waits for something that it could do without', good: true, why: 'One word on the page is missing, and the page takes everything down with it. It has to decide two things: how long it waits, and what it says if nothing comes.' },
      { say: 'Lisbon is too far from the mountain', why: 'Yesterday it was as far, and the page was quick.' },
    ],
    views: ['journey', 'answers'],
  },
];

export const call = (id) => calls.find((c) => c.id === id);

/** The step of the lesson, told from the other side: the complaint first, and the cause as a question. */
export function asCall(lesson, c) {
  const [, n] = c.from.split('/');
  const { files, open, show, before, goal, hints, answer, best, because, knobs, scene, focus, seconds, rows, tell, wall, inbox, locked } = { ...lesson.steps[n], before: c.before };
  return {
    title: c.title, text: `**${c.who}:** “${c.says}”\n\n**What you know:** ${c.desk}`, gate: true, views: c.views,
    choose: { ask: 'What is wrong?', options: c.causes },
    files, open, show, before, goal, hints, answer, best, because, knobs, scene, focus, seconds, rows, tell, wall, inbox, locked,
  };
}
