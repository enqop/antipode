// The lessons, as the page gets them: packed by Vite, each one with the texts of its files.
import { source } from '../lesson.js';

const lessons = import.meta.glob('../../lessons/*/lesson.js', { import: 'default' });
const texts = import.meta.glob(['../../lessons/*/*', '!../../lessons/*/lesson.js'], { query: '?raw', import: 'default' });

source.lesson = (id) => lessons[`../../lessons/${id}/lesson.js`]();
// A lesson can borrow a file from another one: ../passwords/sessions.js.
const straight = (path) => path.replace(/[^/]+\/\.\.\//g, '');
source.text = (id, name) => texts[`../../lessons/${straight(`${id}/${name}`)}`]();
