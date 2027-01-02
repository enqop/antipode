// Something to say to Claude Code. In this repository a skill is called /mentor.
// Installed as a plugin, in a project of your own, it is /antipode-lessons:mentor.

import { Card } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import { ToggleGroup } from '@/components/ui/toggle-group';
import { Check, Copy } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { spoken } from '../content/skills.js';
import { store } from './dom.js';

const listeners = new Set<() => void>();
/** Do they work in a project of their own? The answer is the same on all pages, and is remembered. */
export const useOwn = (): boolean => useSyncExternalStore((f) => (listeners.add(f), () => listeners.delete(f)), () => store.get('own', false));

export const Where = () => (
  <ToggleGroup label="Where do you use Claude Code?" value={useOwn() ? 'own' : 'here'} onValueChange={(v) => (store.set('own', v === 'own'), listeners.forEach((f) => f()))}
    items={[{ value: 'here', label: 'In this repository' }, { value: 'own', label: 'In my own project' }]} />
);

/** One sentence, and a button that copies it. */
export function Line({ text }: { text: string }) {
  const [copied, set] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => set(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);
  const [, skill, rest] = /^(\/[\w:-]+)?([\s\S]*)$/.exec(text)!;
  return (
    <Card className="flex-row items-start gap-2 py-1.5 ps-4 pe-1.5">
      <p className="min-w-0 flex-1 py-2 wrap-anywhere">{skill && <strong className="font-mono text-link">{skill}</strong>}{rest}</p>
      <IconButton label={copied ? 'Copied' : `Copy: ${text}`} tooltip={false} icon={copied ? <Check /> : <Copy />} onClick={() => navigator.clipboard?.writeText(text).then(() => set(true))} />
    </Card>
  );
}

export const AskLine = ({ text }: { text: string }) => (
  <>
    <Line text={spoken(text, useOwn())} />
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><Where /><a className="link touch-target py-1.5" href="#mentor">How does this work?</a></div>
  </>
);
