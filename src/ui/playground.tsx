// The playground: an empty planet, your files, and a night written in plain sentences.

import { Accordion } from '@/components/ui/accordion';
import { ActionButton } from '@/components/ui/action-button';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Copy, Mail, Play, Plus, RotateCcw, Share2, TriangleAlert, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { additions, beginnings, commands, pack, unpack } from '../content/playground.js';
import { SENTENCES } from '../sim/night.js';
import { CodeEditor, useFiles } from './code-editor';
import { night, SENT } from './night.js';
import { Listing, OneOf, Say, useLoaded } from './parts';
import { perform } from './runner.js';
import { RunButton, Stage, useStage } from './stage';

const NIGHT = 'night.txt';
type Files = Record<string, string>;
interface Start { files: Files; from: string; sent?: boolean; lost?: boolean }

/** `at` is a beginning, or a whole night that somebody has sent in a link. */
async function startOf(at?: string): Promise<Start> {
  const from = beginnings.some((b: any) => b.id === at) ? at! : night.from();
  const mine = { files: night.files(from), from };
  if (!at || at === from) return mine;
  try {
    return { files: await unpack(at), from: SENT, sent: true };
  } catch {
    return { ...mine, lost: true };
  }
}

export function PlaygroundPage({ at }: { at?: string }) {
  const start = useLoaded(() => startOf(at), [at]);
  return start ? <Ground start={start} /> : <div className="page min-h-dvh" />;
}

function Ground({ start }: { start: Start }) {
  const [from, begin] = useState(start.from);
  const [guest, know] = useState(start.sent);
  const [lost, forget] = useState(start.lost);
  const [link, share] = useState<string>();
  const [said, say] = useState('');
  const desk = useFiles(start.files);
  const turn = useRef(0);
  const editor = useRef<HTMLDivElement>(null);
  const stage = useStage({ views: ['planet'], seconds: 9, idle: guest ? 'Read the files first. Nothing runs before you press the button.' : 'Press Run, and the night begins.' });
  const show = [NIGHT, ...Object.keys(desk.files).filter((f) => f !== NIGHT)];
  const keep = (id = from) => (night.keep(id, desk.now), share(undefined), lose(undefined));
  const [lostFiles, lose] = useState<Files>();
  const known = beginnings.find((b: any) => b.id === from);

  async function run() {
    const mine = ++turn.current;
    say('');
    desk.fail(null);
    stage.busy(true);
    const result = await perform({ kind: 'scene', module: 'content/playground.js', name: 'play', args: { files: desk.now } });
    if (mine !== turn.current || result.cancelled) return;
    stage.busy(false);
    if (result.ok) (stage.show(result, { loud: true }), desk.point(result.report));
    else (stage.fail(), desk.fail(result.mistake));
  }
  useEffect(() => {
    if (!start.sent && !start.lost) run();
    return () => void (turn.current = -1e9);
  }, []);

  const choose = (id: string) => {
    begin(id);
    know(false);
    forget(false);
    desk.put(night.files(id));
    desk.look(NIGHT);
    keep(id);
    if (id !== SENT) run();
  };
  /** The files as they came, and one way back. */
  const over = () => {
    const mine = desk.now;
    desk.put({ ...(known!.files as unknown as Files) });
    desk.look(NIGHT);
    keep();
    lose(mine);
    run();
    editor.current?.querySelector('textarea')?.focus({ preventScroll: true });
  };
  const undo = () => {
    desk.put(lostFiles!);
    keep();
    run();
    editor.current?.querySelector('textarea')?.focus({ preventScroll: true });
  };
  const add = (a: any) => {
    const made: Files = a.add(desk.now);
    desk.put({ ...desk.now, ...made });
    const [file] = Object.keys(made);
    desk.look(file);
    keep();
    say(`${file} is open in the editor now.`);
    // The button is gone. Go on in the file that it has made.
    requestAnimationFrame(() => editor.current?.querySelector('textarea')?.focus());
  };
  const tell = (sentence: string) => {
    desk.replace({ [NIGHT]: `${desk.now[NIGHT].replace(/\s*$/, '')}\n${sentence}\n` }, show);
    keep();
    say(`Added as the last line of ${NIGHT}.`);
  };

  return (
    <div className="page py-10 lg:py-12">
      <PageHeader title="Playground" description="A planet of your own. Write down who comes and what goes wrong, change the code, and watch. Nothing here can break, and nothing costs money." className="mb-6" />
      {guest && <Alert className="mb-6 max-w-3xl" icon={<Mail />} title="Somebody sent you this night">Read it first, like every program that comes from somebody else. Then press Run. It can only touch the planet on this page.</Alert>}
      {lost && <Alert className="mb-6 max-w-3xl" tone="warning" icon={<TriangleAlert />} title="This link is damaged, so nothing could be opened">Maybe a part of it was cut off?</Alert>}
      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span aria-hidden="true" className="text-muted-foreground">Begin with</span>
        <OneOf label="Begin with" items={[...beginnings.map((b: any) => ({ value: b.id, label: b.name })), ...(from === SENT || night.sent() ? [{ value: SENT, label: 'From a link' }] : [])]} value={from} onChange={choose} />
      </div>
      <div className="grid grid-cols-1 items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <div ref={editor} className="flex min-w-0 flex-col gap-4">
          <CodeEditor tall desk={desk} show={show} onEdit={(p, t) => (desk.edit(p, t), keep())} onRun={run} action={<RunButton size="sm" busy={stage.state.busy} onRun={run}><Play />Run</RunButton>} />
          <div className="flex flex-wrap items-center gap-2">
            {additions.filter((a: any) => !a.has(desk.files)).map((a: any) => <Button key={a.name} size="sm" variant="ghost" onClick={() => add(a)}><Plus />{a.name}</Button>)}
            {window === window.top && <Button size="sm" variant="ghost" onClick={async () => share(`${location.href.split('#')[0]}#playground-${await pack(desk.now)}`)}><Share2 />Share</Button>}
            {known && night.changed(from) && <Button size="sm" variant="ghost" onClick={over}><RotateCcw />Start over</Button>}
            {lostFiles && <Button size="sm" variant="ghost" onClick={undo}><Undo2 />Bring back my files</Button>}
          </div>
          {link && (
            <div className="enter flex items-end gap-2">
              <Field className="flex-1" label="A link to this night" description="It holds all the files. Nothing is stored anywhere else."><Input readOnly value={link} className="font-mono" onFocus={(e) => e.currentTarget.select()} /></Field>
              <ActionButton variant="outline" className="mb-6.5" done="Copied" failed="Press Ctrl C" onAction={() => navigator.clipboard.writeText(link)}><Copy />Copy</ActionButton>
            </div>
          )}
          <p role="status" className="empty:hidden">{said}</p>
        </div>
        <Stage of={stage.state} className="lg:sticky lg:top-20 lg:row-span-2" />
        <Accordion as="h2" defaultValue={innerWidth > 1000 ? ['say'] : []} items={[
          {
            value: 'say', title: 'What can happen in a night',
            content: (
              <>
                <p>Every line of {NIGHT} is one sentence. Press one to add it.</p>
                <ul className="mt-3 -mx-3">
                  {SENTENCES.map(([s, what]: string[]) => (
                    <li key={s}><Button variant="ghost" onClick={() => tell(s)} className="h-auto min-h-11 w-full flex-col items-start gap-0.5 whitespace-normal rounded-field px-3 py-2 text-start font-normal"><code className="text-link wrap-anywhere">{s}</code><span className="text-muted-foreground">{what}</span></Button></li>
                  ))}
                </ul>
              </>
            ),
          },
          {
            value: 'own', title: 'The same on your own account',
            content: (
              <div className="flex flex-col gap-4">
                <p>These files are real. In an empty folder on your computer, with Node.js installed:</p>
                {commands(desk.files).map(([say, run]: string[]) => <div key={say}><p className="mb-2"><Say>{say}</Say></p><Listing path="" title={null} code={run} /></div>)}
              </div>
            ),
          },
        ]} />
      </div>
    </div>
  );
}
