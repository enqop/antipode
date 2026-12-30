import { Empty } from '@/components/ui/empty';
import { SiteHeader } from '@/components/ui/site-header';
import { ColorModeButton } from '@/components/ui/theme';
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import logo from '../../assets/icon.svg';
import { lesson, lessons } from '../content/curriculum.js';
import './packed.js';
import { HomePage } from './home';
import { LessonsPage } from './lessons';
import { LessonPage } from './lesson';
import './styles/index.css';

/** A room: its name, and how to get it. The address is what stands behind the #. */
const ROOMS: Record<string, [string, () => Promise<(props: { at?: string }) => ReactNode>]> = {
  home: ['Antipode', async () => HomePage],
  lessons: ['Lessons', async () => LessonsPage],
  atlas: ['Atlas', async () => (await import('./atlas')).AtlasPage],
  errors: ['Errors', async () => (await import('./errors')).ErrorsPage],
  security: ['Security', async () => (await import('./security')).SecurityPage],
  playground: ['Playground', async () => (await import('./playground')).PlaygroundPage],
  mentor: ['Mentor', async () => (await import('./mentor')).MentorPage],
  shift: ['The night shift', async () => (await import('./shift')).ShiftPage],
  facts: ['Facts', async () => (await import('./facts')).FactsPage],
};
const MENU = ['lessons', 'atlas', 'errors', 'security', 'playground', 'mentor'];

interface Place { key: string; title: string; room?: string; at?: string; step?: number }
/** #cache/2 is the third step of a lesson. #atlas-r2 is the room called atlas, opened at R2. */
function placeOf(hash: string): Place {
  const id = hash.slice(1) || 'home';
  const [, name, step] = /^([a-z0-9-]+?)(?:\/(\d+))?$/.exec(id) ?? [];
  if (name && lesson(name)) return { key: `lesson ${name}`, title: lesson(name)!.title, room: 'lessons', at: name, step: step ? Number(step) : undefined };
  const [, room, at] = /^(atlas|errors|security|playground|shift)-(.+)$/.exec(id) ?? [];
  if (room) return { key: id, title: ROOMS[room][0], room, at };
  return Object.hasOwn(ROOMS, id) ? { key: id, title: ROOMS[id][0], room: id } : { key: id, title: 'Nothing here' };
}

/** One broken page must not take the menu with it. */
class Net extends Component<{ children: ReactNode }, { mistake?: string }> {
  state: { mistake?: string } = {};
  static getDerivedStateFromError = (e: unknown) => ({ mistake: e instanceof Error ? e.message : String(e) });
  render() {
    return this.state.mistake === undefined ? this.props.children
      : <Empty className="py-28" title="This page has stumbled" description={`Your progress is saved. The reason: ${this.state.mistake}`} action={<a className="link" href="#lessons" onClick={() => setTimeout(() => location.reload())}>Open the lessons again</a>} />;
  }
}

function App() {
  const [place, go] = useState(() => placeOf(location.hash));
  const [Page, open] = useState<{ key: string; at?: string; page: ((props: any) => ReactNode) | null; mistake?: string }>();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  useEffect(() => {
    const move = () => go(placeOf(location.hash));
    addEventListener('hashchange', move);
    return () => removeEventListener('hashchange', move);
  }, []);

  useEffect(() => {
    let mine = true;
    const { key, room } = place;
    const lessonPlace = key.startsWith('lesson ');
    (lessonPlace ? Promise.resolve(LessonPage) : room ? ROOMS[room][1]() : Promise.resolve(null)).then(
      (page) => mine && open({ key, at: place.at, page }),
      (e) => mine && (console.error(e), open({ key, page: null, mistake: e.message })));
    document.title = key === 'home' ? 'Antipode' : `${place.title} · Antipode`;
    return () => void (mine = false);
  }, [place.key]);

  // A new page begins at the top, and a screen reader begins with it.
  useEffect(() => {
    if (!Page) return;
    if (!place.at || place.key.startsWith('lesson ')) scrollTo({ top: 0, behavior: 'instant' });
    if (!first.current) main.current?.focus({ preventScroll: true });
    first.current = false;
  }, [Page?.key]);

  const ready = Page?.key === place.key;
  return (
    <>
      <a href="#main" onClick={(e) => (e.preventDefault(), main.current?.focus())} className="sr-only z-50 rounded-control bg-card px-4 py-3 focus:not-sr-only focus:fixed focus:start-2 focus:top-2">Skip to the content</a>
      <SiteHeader brand={<span className="flex min-h-11 items-center gap-2.5"><img src={logo} alt="" width={30} height={30} />Antipode</span>} homeHref="#home"
        nav={MENU.map((id) => ({ label: ROOMS[id][0], href: `#${id}` }))} currentPath={place.room && `#${place.room === 'shift' ? 'lessons' : place.room}`} actions={<ColorModeButton />} />
      <main ref={main} id="main" tabIndex={-1} className="flex-1" aria-busy={!ready || undefined}>
        {!Page ? null : Page.page ? <Net key={Page.key}><Page.page at={Page.at} step={ready ? place.step : undefined} /></Net>
          : <Empty className="py-28" title={Page.mistake ? 'This page could not be opened' : 'There is nothing at this address'} description={Page.mistake} action={<a className="link" href="#lessons">Here are all {lessons.length} lessons</a>} />}
      </main>
      <footer className="border-separator border-t">
        <div className="page flex flex-wrap justify-between gap-x-8 gap-y-2 py-6 text-muted-foreground">
          <p>Antipode is an independent project. It is not made or endorsed by Cloudflare.</p>
          <a className="link" href="#facts">Where the numbers come from</a>
        </div>
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
