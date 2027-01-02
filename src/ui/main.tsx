import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Empty } from '@/components/ui/empty';
import { SiteHeader } from '@/components/ui/site-header';
import { ColorModeButton } from '@/components/ui/theme';
import { RotateCw } from 'lucide-react';
import { Component, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import logo from '../../assets/icon.svg';
import { lesson, lessons } from '../content/curriculum.js';
import { store } from './dom.js';
import { night } from './night.js';
import './packed.js';
import { placeOf } from './place.js';
import { arrive, remember } from './scroll.js';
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
const here = (): Place => {
  const p = placeOf(location.hash, ROOMS);
  return { ...p, title: p.key.startsWith('lesson ') ? lesson(p.at)!.title : p.room ? ROOMS[p.room][0] : 'Nothing here' };
};

/** Files with old names are gone after a new version is published. Looking again helps, but once is enough. */
addEventListener('vite:preloadError', () => {
  if (!navigator.onLine) return;
  try {
    if (Date.now() - Number(sessionStorage.getItem('antipode-again') ?? 0) < 600_000) return;
    sessionStorage.setItem('antipode-again', String(Date.now()));
  } catch {
    return; // Nothing can be remembered here, so this could go round and round.
  }
  location.reload();
});
const MISSING = /dynamically imported module|importing a module script|module script failed|unable to preload|failed to fetch/i;

/** One broken page must not take the menu with it. */
class Net extends Component<{ children: ReactNode; room?: string }, { mistake?: string }> {
  state: { mistake?: string } = {};
  static getDerivedStateFromError = (e: unknown) => ({ mistake: e instanceof Error ? e.message : String(e) });
  render() {
    const { mistake } = this.state;
    if (mistake === undefined) return this.props.children;
    return <Stumbled mistake={mistake} room={this.props.room} />;
  }
}

function Stumbled({ mistake, room }: { mistake: string; room?: string }) {
  const missing = MISSING.test(mistake);
  const own = room === 'playground' ? night.now() : undefined;
  const save = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([Object.entries(own!).map(([name, text]) => `===== ${name} =====\n${text}\n`).join('\n')], { type: 'text/plain' }));
    a.download = 'my-night.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  };
  return (
    <Empty role="alert" className="py-28" title={missing ? 'A part of this page did not arrive' : 'This page has stumbled'}
      description={missing ? 'Maybe there is a new version of Antipode, or no network at the moment. What you have done is saved in this browser.' : `What you have done is saved in this browser. The reason: ${mistake}`}
      action={<>
        <Button onClick={() => location.reload()}><RotateCw />Reload the page</Button>
        {own && !missing && <Button variant="outline" onClick={save}>Save my files</Button>}
        {own && !missing && <Button variant="outline" onClick={() => (night.again(), location.replace('#playground'), location.reload())}>Start again with the first files</Button>}
        <ButtonLink variant="ghost" href="#lessons">All lessons</ButtonLink>
      </>} />
  );
}

/** Said once, and only when it is true: some browsers do not let a page keep anything. */
const useRefused = () => useSyncExternalStore(store.listen, () => store.refused);

function App() {
  const [place, go] = useState(here);
  const refused = useRefused();
  const [Page, open] = useState<{ key: string; at?: string; page: ((props: any) => ReactNode) | null; mistake?: string }>();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  useEffect(() => {
    const move = () => go(here());
    addEventListener('hashchange', move);
    return () => removeEventListener('hashchange', move);
  }, []);

  useEffect(() => {
    let mine = true;
    const { key, room } = place;
    const lessonPlace = key.startsWith('lesson ');
    (lessonPlace ? Promise.resolve(LessonPage) : room ? ROOMS[room][1]() : Promise.resolve(null)).then(
      (page) => mine && open({ key, at: place.at, page }),
      (e) => mine && (console.error(e), open({ key, page: null, at: place.at, mistake: e.message })));
    document.title = key === 'home' ? 'Antipode' : `${place.title} · Antipode`;
    return () => void (mine = false);
  }, [place.key, place.at]);

  // A new page begins at the top, and a screen reader begins with it.
  useEffect(() => {
    if (!Page) return;
    const stop = arrive();
    if (!first.current) main.current?.focus({ preventScroll: true });
    first.current = false;
    return stop;
  }, [Page?.key]);

  const ready = Page?.key === place.key;
  return (
    <>
      <a href="#main" onClick={(e) => (e.preventDefault(), main.current?.focus())} className="sr-only z-50 rounded-control bg-card px-4 py-3 focus:not-sr-only focus:fixed focus:start-2 focus:top-2">Skip to the content</a>
      <SiteHeader brand={<span className="flex min-h-11 items-center gap-2.5"><img src={logo} alt="" width={30} height={30} />Antipode</span>} homeHref="#home"
        nav={MENU.map((id) => ({ label: ROOMS[id][0], href: `#${id}` }))} currentPath={place.room && `#${place.room === 'shift' ? 'lessons' : place.room}`} actions={<ColorModeButton />} />
      <main ref={main} id="main" tabIndex={-1} className="flex-1" aria-busy={!ready || undefined}>
        {refused && <Alert tone="warning" className="page mt-4" title="This browser keeps nothing from this page">Maybe it is a private window, or its storage is full. Everything works, but what you have done is gone when you close the page.</Alert>}
        {!Page ? null : Page.page ? <Net key={Page.key} room={place.room}><Page.page at={Page.at} step={ready ? place.step : undefined} /></Net>
          : Page.mistake ? <Stumbled mistake={Page.mistake} /> : <Empty className="py-28" title="There is nothing at this address" action={<a className="link touch-target" href="#lessons">Here are all {lessons.length} lessons</a>} />}
      </main>
      <footer className="border-separator border-t">
        <div className="page flex flex-wrap justify-between gap-x-8 gap-y-2 py-6 text-muted-foreground">
          <p>Antipode is an independent project. It is not made or endorsed by Cloudflare.</p>
          <p className="flex flex-wrap gap-x-6 gap-y-2"><a className="link touch-target" href="#facts">Where the numbers come from</a><a className="link touch-target" href="./licenses.txt">Licenses</a></p>
        </div>
      </footer>
    </>
  );
}

remember();
createRoot(document.getElementById('root')!).render(<App />);
