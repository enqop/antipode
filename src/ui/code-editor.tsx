// A small code editor: a text field with a colored copy of its text behind it.
// The design system has no editor, so this part is our own. The tabs above it are not.

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/components/lib/cn';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { calm } from './dom.js';
import { PaintedLines } from './parts';

type Files = Record<string, string>;
export interface Trouble { file?: string; line?: number; message: string; title?: string }

/** Files that somebody works on: which one is open, which lines are new, and where the mistake is. */
export function useFiles(first: Files) {
  const now = useRef(first);
  const [files, set] = useState(first);
  const [path, look] = useState<string>();
  const [hot, setHot] = useState<{ path: string; lines: Set<number> } | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const put = (next: Files) => ((now.current = next), set(next));
  return {
    files, path, look, hot, trouble,
    /** The files at this moment, also in a function that was made earlier. */
    get now() { return now.current; },
    put,
    edit(p: string, text: string) {
      put({ ...now.current, [p]: text });
      setHot(null);
      setTrouble(null);
    },
    /** Put in new text and point at the lines that changed. */
    replace(next: Files, show: string[], { mark = true } = {}) {
      const old = now.current;
      const changed = show.filter((p) => next[p] !== undefined && next[p] !== old[p]);
      const [p] = changed;
      if (p) {
        const before = new Set(old[p]?.split('\n'));
        setHot(mark ? { path: p, lines: new Set(next[p].split('\n').flatMap((l, i) => (before.has(l) ? [] : [i]))) } : null);
        look(p);
      } else if (!mark) setHot(null);
      setTrouble(null);
      put({ ...old, ...next });
    },
    /** Somebody's visit ended in an error of the code. Most of the time we know the line. */
    point(report: any) {
      const own = (v: any) => v.error?.file && now.current[v.error.file] !== undefined;
      const v = report?.visits?.find((v: any) => own(v) && v.error.line) ?? report?.visits?.find(own);
      if (!v) return;
      const { line, message } = v.error;
      // A new version that is still being tried out has a file of its own.
      const file = v.error.file === 'src/index.js' && now.current['next/index.js'] !== undefined ? 'next/index.js' : v.error.file;
      const said = line ? now.current[file].split('\n')[line - 1] : '';
      if (said === undefined) return;
      const lost = /undefined/.test(message) && [...said.matchAll(/\benv\.(\w+)/g)].map((m) => m[1]).find((n) => !now.current['wrangler.jsonc']?.includes(`"${n}"`));
      setTrouble({ file, line, message: `${message}${lost ? ` There is no "${lost}" in wrangler.jsonc.` : ''}` });
    },
    fail(m: Trouble | null) {
      setTrouble(m);
      if (m?.file && m.file in now.current) look(m.file);
    },
  };
}
export type Desk = ReturnType<typeof useFiles>;

/** `show`: the files with a tab. `open`: those that can be changed. */
export function CodeEditor({ desk, show, open = show, onEdit, onRun, tall, action }: {
  desk: Desk; show: string[]; open?: string[]; onEdit: (path: string, text: string) => void; onRun: () => void; tall?: boolean;
  /** The one thing to do with these files. It stays in sight while somebody works on a long one. */
  action?: ReactNode;
}) {
  const path = desk.path && show.includes(desk.path) ? desk.path : show[0];
  const text = desk.files[path] ?? '';
  const { trouble, hot } = desk;
  const locked = !open.includes(path);
  const [said, say] = useState(false);
  const leave = useRef(false);
  const way = useId();
  const field = useRef<HTMLTextAreaElement>(null);

  const type = (s: string) => document.execCommand('insertText', false, s);
  /** Move whole lines to the right or to the left, the way every editor does. The change can be taken back with Ctrl Z. */
  const shift = (el: HTMLTextAreaElement, out: boolean) => {
    const { value, selectionStart: a, selectionEnd: b } = el;
    const from = value.lastIndexOf('\n', a - 1) + 1;
    const end = value.indexOf('\n', b > a && value[b - 1] === '\n' ? b - 1 : b);
    const to = end < 0 ? value.length : end;
    const old = value.slice(from, to);
    const text = old.split('\n').map((l) => (out ? l.replace(/^ {1,2}/, '') : l && `  ${l}`)).join('\n');
    if (text === old) return;
    el.setSelectionRange(from, to);
    type(text);
    el.setSelectionRange(a === b ? Math.max(from, a + text.length - old.length) : from, a === b ? Math.max(from, a + text.length - old.length) : from + text.length);
  };
  const press = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const { value, selectionStart, selectionEnd } = el;
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) (e.preventDefault(), onRun());
    else if (e.key === 'Escape') leave.current = true;
    else if (e.key === 'Tab' && !leave.current && !locked) {
      e.preventDefault();
      if (e.shiftKey || value.slice(selectionStart, selectionEnd).includes('\n')) shift(el, e.shiftKey);
      else type('  ');
      say(true);
    } else if (e.key === '}' && !locked && /(^|\n) {2,}$/.test(value.slice(0, selectionStart)) && selectionStart === selectionEnd) {
      e.preventDefault();
      el.setSelectionRange(selectionStart - 2, selectionStart);
      type('}');
    }
    else if (e.key === 'Enter' && !e.shiftKey && !locked) {
      // Keep the indentation of the line above.
      const before = value.slice(0, selectionStart);
      const line = before.slice(before.lastIndexOf('\n') + 1);
      const pad = /^\s*/.exec(line)![0] + (/[{([]\s*$/.test(line) ? '  ' : '');
      if (pad) (e.preventDefault(), type(`\n${pad}`));
    } else if (e.key !== 'Shift') leave.current = false;
  };
  /** What a small keyboard hides. The focus stays in the text, so the keyboard stays, too. */
  const KEYS: [string, string, () => void][] = [
    ['→', 'Move to the right', () => shift(field.current!, false)], ['←', 'Move to the left', () => shift(field.current!, true)],
    ...["{", "}", "(", ")", "[", "]", "'", '"', '`', '=', ';', ':', '/'].map((k): [string, string, () => void] => [k, `Write ${k}`, () => void type(k)]),
    ['↶', 'Undo', () => void document.execCommand('undo')],
  ];

  // Whoever pressed the button wants to know why it did not run. On a phone, that stands below the screen.
  const alert = useRef<HTMLDivElement>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (trouble && asked.current) alert.current?.scrollIntoView({ behavior: calm() ? 'instant' : 'smooth', block: 'nearest' });
  }, [trouble]);

  return (
    <div className="flex min-w-0 flex-col gap-3" data-editor onClickCapture={() => void (asked.current = true)} onKeyDownCapture={() => void (asked.current = true)}>
      <Card>
        <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1.5 border-separator border-b bg-card p-1.5', action && 'sticky top-16 z-10 max-lg:static')}>
        {show.length > 1 ? (
          <Tabs value={path} onValueChange={desk.look} className="min-w-0 flex-auto">
            <TabsList label="Files">
              {show.map((f) => <TabsTrigger key={f} value={f} className="px-3.5 font-mono type-small">{f}{!open.includes(f) && <small className="font-sans opacity-80">read only</small>}</TabsTrigger>)}
            </TabsList>
          </Tabs>
        ) : <p className="min-w-0 flex-auto px-2.5 py-1 font-mono type-small">{path}{locked && <small className="ms-2 font-sans text-muted-foreground">read only</small>}</p>}
        {action}
        </div>
        <div className="paper-roll" style={tall ? { maxHeight: 'min(62vh, 35rem)' } : undefined}>
          <div className="paper">
            <pre aria-hidden="true"><PaintedLines path={path} code={text} mark={(i) => (trouble?.file === path && trouble.line === i + 1 ? 'bad' : hot?.path === path && hot.lines.has(i) ? 'hot' : undefined)} /></pre>
            {/* livery-allow native-control: a clear field lies on a colored copy of its text, letter on letter */}
            <textarea ref={field} value={text} readOnly={locked} onChange={(e) => onEdit(path, e.target.value)} onKeyDown={press}
              aria-label={`${path}${locked ? ', can only be read' : ''}`} aria-describedby={way} spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off" />
          </div>
        </div>
        {!locked && (
          <div role="toolbar" aria-label="Keys for code" className="keys gap-1 overflow-x-auto border-separator border-t p-1.5">
            {KEYS.map(([sign, name, press]) => <Button key={name} size="sm" variant="secondary" aria-label={name} className="min-w-10 font-mono" onPointerDown={(e) => e.preventDefault()} onClick={() => (field.current?.focus(), press())}>{sign}</Button>)}
          </div>
        )}
        <p id={way} className={said ? 'type-small border-separator border-t px-4 py-2 text-muted-foreground' : 'sr-only'}>Tab moves the text to the right, Shift Tab to the left. To leave the code, press Escape and then Tab.</p>
      </Card>
      {trouble && <Alert ref={alert} className="scroll-my-20" tone="destructive" title={trouble.title ?? (trouble.file ? `${trouble.file}${trouble.line ? `, line ${trouble.line}` : ''}` : 'This does not run')}>{trouble.message}</Alert>}
    </div>
  );
}
