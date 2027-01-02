// The pieces of a page that come up again and again. Each one is made of the design system's own parts.

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CodeBlock } from '@/components/ui/code-block';
import { Fieldset } from '@/components/ui/field';
import { cn } from '@/components/lib/cn';
import { type SelectProps } from '@/components/ui/select';
import { Term } from '@/components/ui/term';
import { ToggleGroup } from '@/components/ui/toggle-group';
import { Circle, CircleCheck, CircleDot, CircleMinus, CircleX } from 'lucide-react';
import { createElement, Fragment, useEffect, useState, type ReactNode } from 'react';
import { fact, link, source } from '../../facts/facts.js';
import { glossary } from '../content/glossary.js';
import { paintLines } from './colors.js';
import { calm } from './dom.js';
import { flat, inline, md } from './md.js';

// ------------------------------------------------------------------ words ---

const known = new Map<string, ReactNode>();

/** The HTML of md.js as elements, with a real explanation behind each word that has one. */
function elements(html: string): ReactNode {
  if (!known.has(html)) known.set(html, children(new DOMParser().parseFromString(html, 'text/html').body));
  return known.get(html);
}
const children = (parent: Node): ReactNode[] =>
  [...parent.childNodes].map((node, key) => {
    if (!(node instanceof Element)) return node.textContent;
    const word = node.getAttribute('data-term');
    if (word) return <Term key={key} name={word} definition={glossary[word]}>{node.textContent}</Term>;
    const { class: className, ...rest } = Object.fromEntries([...node.attributes].map((a) => [a.name, a.value]));
    return createElement(node.localName, { ...rest, className, key }, ...children(node));
  });

/** A sentence with **bold**, `code`, links and words that explain themselves. */
export const Say = ({ children }: { children?: string | null }) => (children ? <span className="said">{elements(inline(children))}</span> : null);
/** The same with nothing to press, for a text that is a button itself. */
export const Flat = ({ children }: { children: string }) => <span className="said min-w-0">{elements(flat(children))}</span>;
/** Paragraphs and lists. */
export const Prose = ({ children, className }: { children?: string; className?: string }) => (children ? <div className={cn('prose', className)}>{elements(md(children))}</div> : null);

/** The small link behind a number that says where it comes from. */
export function Source({ f }: { f: any }) {
  const { say, word } = source(f);
  return <a className="source" href={link(f)} target="_blank" rel="noopener" aria-label={say}>{word}</a>;
}
/** Facts by name, each with its source. */
export const Numbers = ({ of }: { of: string[] }) => (
  <ul className="bullets">{of.map((n) => <li key={n}>{fact(n).say} <Source f={fact(n)} /></li>)}</ul>
);

// ------------------------------------------------------------------- code ---

const line = (pieces: any[]) => pieces.map((p, i) => (typeof p === 'string' ? <Fragment key={i}>{p}</Fragment> : <span key={i} className={p[0]}>{p[1]}</span>));

/** Code that can only be read. `path` decides the colors, `title` is what stands above it. */
export function Listing({ path, code, title = path, className }: { path: string; code: string; title?: string | null; className?: string }) {
  const lines = paintLines(path, code);
  return <CodeBlock code={code} title={title ?? undefined} lineNumbers={false} renderLine={(_, i) => line(lines[i] ?? [])} className={className} aria-label={title ?? 'Code'} />;
}
/** The same line by line, each with its number, so that a long line can go on below without a lie about where it is. */
export const PaintedLines = ({ path, code, mark }: { path: string; code: string; mark: (i: number) => string | undefined }) => paintLines(path, code).map((l, i) => <div key={i} data-n={i + 1} className={mark(i)}>{line(l)}{'\n'}</div>);

// ---------------------------------------------------------------- answers ---

export type Mark = 'open' | 'picked' | 'right' | 'almost' | 'wrong' | 'rest';
/** The same for those who do not see the sign. */
const HEARD: Partial<Record<Mark, string>> = { right: ' (right)', almost: ' (works, too)', wrong: ' (not right)' };
const MARKS: Record<Mark, [ReactNode, string]> = {
  open: [<Circle key="i" className="text-input" />, ''],
  picked: [<CircleDot key="i" />, 'border-(--hold-edge) bg-hold-soft'],
  right: [<CircleCheck key="i" className="text-success-text" />, 'border-success-text bg-success-soft hover:bg-success-soft'],
  almost: [<CircleMinus key="i" className="text-muted-foreground" />, 'border-muted-foreground bg-muted hover:bg-muted'],
  wrong: [<CircleX key="i" className="text-ember" />, 'border-ember bg-ember-wash hover:bg-ember-wash'],
  rest: [<Circle key="i" className="text-input" />, 'opacity-65'],
};

/** One answer to a question. Choosing it does something at once, so it is a button. */
export function Answer({ mark, pressed, onClick, disabled, children }: { mark: Mark; pressed?: boolean; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  const [icon, look] = MARKS[mark];
  return (
    <Button variant="outline" aria-pressed={pressed} disabled={disabled} onClick={onClick} data-answer={mark}
      className={cn('h-auto min-h-12 w-full justify-start gap-3 whitespace-normal rounded-field px-4 py-3 text-start font-normal leading-snug data-disabled:not-aria-busy:opacity-100 [&_svg:first-child]:size-5', look)}>
      {icon}<span className="min-w-0">{children}{HEARD[mark] && <span className="sr-only">{HEARD[mark]}</span>}</span>
    </Button>
  );
}

/** A question and its answers. */
export const Question = ({ ask, hide, children }: { ask: ReactNode; hide?: boolean; children: ReactNode }) => (
  <Fieldset legend={ask} className={cn('gap-2 [&>div:first-child]:mb-2', hide && '[&>div:first-child]:sr-only')}>{children}</Fieldset>
);

/** What was right, and why. It is read out when it comes. */
export const Why = ({ first, children }: { first?: string; children?: string }) => (
  <div role="status" className="empty:hidden">{children ? <p className="enter px-4 pt-1 pb-2">{first && <strong>{first} </strong>}<Say>{children}</Say></p> : null}</div>
);

export interface Verdict { met?: boolean; say?: string | null; and?: string | null; mistake?: string }
/** What came of it: reached, or not yet. `quiet`: the page says it aloud in another place. */
export function Outcome({ of, quiet }: { of: Verdict | null; quiet?: boolean }) {
  const role = quiet ? undefined : 'status';
  if (!of || (!of.say && !of.mistake)) return quiet ? null : <div role="status" className="hidden" />;
  if (of.mistake) return <Alert tone="destructive" title="Something in the simulator broke">{of.mistake}</Alert>;
  if (of.met) return <Alert role={role} tone="success" className="enter" data-met title={<span className="font-normal"><Say>{of.say}</Say></span>}>{of.and ? <Say>{of.and}</Say> : null}</Alert>;
  return <p role={role}><Say>{of.say}</Say></p>;
}

// ---------------------------------------------------------------- choices ---

export interface Choice { value: any; label: string }
/** One of a few. Values can be anything: they are counted, not spelled. Many or long labels go on in the next line. */
export function OneOf({ label, items, value, onChange, size, className }: { label: string; items: Choice[]; value: any; onChange: (value: any) => void; size?: SelectProps['size']; className?: string }) {
  const long = items.reduce((n, i) => n + i.label.length + 4, 0) > 42;
  return (
    <ToggleGroup label={label} size={size} value={String(items.findIndex((i) => i.value === value))} onValueChange={(v) => onChange(items[Number(v)].value)}
      items={items.map((i, n) => ({ value: String(n), label: i.label }))}
      className={cn(long && 'flex-wrap rounded-field [--hold-fit:calc(var(--radius-field)-0.25rem)] [&>button]:h-auto [&>button]:min-h-[calc(var(--control-height)-0.5rem)] [&>button]:whitespace-normal [&>button]:py-1.5 [&>button]:text-start [&>button]:leading-snug', className)} />
  );
}

// ------------------------------------------------------------------ hooks ---

/** Something worked. A meteor crosses the page. */
export function meteor() {
  if (calm()) return;
  const m = document.createElement('div');
  m.className = 'meteor';
  m.setAttribute('aria-hidden', 'true');
  m.addEventListener('animationend', () => m.remove());
  document.body.append(m);
}

/** Something that has to be loaded. `undefined` until it is there, and the page for accidents if it never comes. */
export function useLoaded<T>(load: () => Promise<T>, deps: unknown[]): T | undefined {
  const [value, set] = useState<T>();
  const [lost, lose] = useState<unknown>();
  useEffect(() => {
    let mine = true;
    set(undefined);
    lose(undefined);
    load().then((v) => mine && set(() => v), (e) => mine && lose(e ?? new Error('Nothing came back.')));
    return () => void (mine = false);
  }, deps);
  if (lost !== undefined) throw lost; // the net in main.tsx catches it, and offers a way on
  return value;
}
