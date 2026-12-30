// A view draws with its own hands. Where it needs a control, it puts one of the design system's here.

import { Accordion } from '@/components/ui/accordion';
import { Select } from '@/components/ui/select';
import { ToggleGroup } from '@/components/ui/toggle-group';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Listing } from '../parts';

/** An element with React in it. Whoever makes one calls `close` at the end. */
export function island(of: ReactNode, className = '') {
  const el = document.createElement('div');
  el.className = className;
  const root = createRoot(el);
  const show = (next: ReactNode) => queueMicrotask(() => flushSync(() => root.render(next)));
  show(of);
  return { el, show, close: () => queueMicrotask(() => root.unmount()) };
}

/** An element that already exists, somewhere inside. */
const Own = ({ el }: { el: Element }) => {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => void host.current!.replaceChildren(el), [el]);
  return <div ref={host} />;
};

/** Things that open. What is in them has been made by the view. */
export const opening = (items: { value: string; title: Element | string; content: Element }[], open: string[] = []) =>
  island(<Accordion as="h3" defaultValue={open} items={items.map((i) => ({ value: i.value, title: typeof i.title === 'string' ? i.title : <Own el={i.title} />, content: <Own el={i.content} /> }))} />, 'opening');

export const listing = (path: string, code: string) => island(<Listing path={path} title={null} code={code} />);

/** One of a few, or one of many. */
export function choice(label: string, items: { value: string; label: string }[], value: string, choose: (value: string) => void) {
  const few = items.length <= 4 && items.reduce((n, i) => n + i.label.length + 4, 0) < 60;
  const draw = (value: string) => few
    ? <ToggleGroup label={label} items={items} value={value} onValueChange={set} />
    : <Select aria-label={label} items={items} value={value} onValueChange={(v) => v != null && set(v as string)} />;
  const set = (v: string) => (it.show(draw(v)), choose(v));
  const it = island(draw(value), 'mb-4 max-w-sm');
  return it;
}
