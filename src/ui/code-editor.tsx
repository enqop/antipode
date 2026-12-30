// A small code editor: a text field with a colored copy of its text behind it.
// The design system has no editor, so this part is our own. The tabs above it are not.

import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { Painted } from './parts';

type Files = Record<string, string>;
export interface Trouble { file?: string; line?: number; message: string }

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
    fail(m: Trouble | null) {
      setTrouble(m);
      if (m?.file && m.file in now.current) look(m.file);
    },
  };
}
export type Desk = ReturnType<typeof useFiles>;

/** `show`: the files with a tab. `open`: those that can be changed. */
export function CodeEditor({ desk, show, open = show, onEdit, onRun, tall }: { desk: Desk; show: string[]; open?: string[]; onEdit: (path: string, text: string) => void; onRun: () => void; tall?: boolean }) {
  const path = desk.path && show.includes(desk.path) ? desk.path : show[0];
  const text = desk.files[path] ?? '';
  const lines = text.split('\n');
  const { trouble, hot } = desk;
  const locked = !open.includes(path);
  const [said, say] = useState(false);
  const leave = useRef(false);
  const way = useId();

  const type = (s: string) => document.execCommand('insertText', false, s);
  const press = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const { value, selectionStart } = e.currentTarget;
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) (e.preventDefault(), onRun());
    else if (e.key === 'Escape') leave.current = true;
    else if (e.key === 'Tab' && !e.shiftKey && !leave.current && !locked) (e.preventDefault(), type('  '), say(true));
    else if (e.key === 'Enter' && !e.shiftKey && !locked) {
      // Keep the indentation of the line above.
      const before = value.slice(0, selectionStart);
      const line = before.slice(before.lastIndexOf('\n') + 1);
      const pad = /^\s*/.exec(line)![0] + (/[{([]\s*$/.test(line) ? '  ' : '');
      if (pad) (e.preventDefault(), type(`\n${pad}`));
    } else if (e.key !== 'Shift') leave.current = false;
  };
  const size = { height: `${lines.length * 1.6 + 1.2}em`, width: `max(100%, ${Math.max(...lines.map((l) => l.length)) + 4}ch)` };

  return (
    <div className="flex min-w-0 flex-col gap-3" data-editor>
      <Card>
        {show.length > 1 ? (
          <Tabs value={path} onValueChange={desk.look} className="border-separator border-b p-1.5">
            <TabsList label="Files">
              {show.map((f) => <TabsTrigger key={f} value={f} className="px-3.5 font-mono type-small">{f}{!open.includes(f) && <small className="font-sans opacity-80">read only</small>}</TabsTrigger>)}
            </TabsList>
          </Tabs>
        ) : <p className="border-separator border-b px-4 py-2.5 font-mono type-small">{path}{locked && <small className="ms-2 font-sans text-muted-foreground">read only</small>}</p>}
        <div className="paper-roll" style={tall ? { maxHeight: 'min(62vh, 35rem)' } : undefined}>
          <div className="gutter" aria-hidden="true">
            {lines.map((_, i) => <span key={i} className={trouble?.file === path && trouble.line === i + 1 ? 'bad' : hot?.path === path && hot.lines.has(i) ? 'hot' : undefined}>{i + 1}</span>)}
          </div>
          <div className="paper">
            <pre aria-hidden="true" style={size}><Painted path={path} code={text} /></pre>
            {/* livery-allow native-control: a clear field lies on a colored copy of its text, letter on letter */}
            <textarea value={text} readOnly={locked} style={size} onChange={(e) => onEdit(path, e.target.value)} onKeyDown={press}
              aria-label={`${path}${locked ? ', can only be read' : ''}`} aria-describedby={way} spellCheck={false} autoCapitalize="off" autoComplete="off" wrap="off" />
          </div>
        </div>
        <p id={way} className={said ? 'type-small border-separator border-t px-4 py-2 text-muted-foreground' : 'sr-only'}>Tab makes a space. To leave the code, press Escape and then Tab.</p>
      </Card>
      {trouble && <Alert tone="destructive" title={trouble.file && trouble.line ? `${trouble.file}, line ${trouble.line}` : 'This does not run'}>{trouble.message}</Alert>}
    </div>
  );
}
