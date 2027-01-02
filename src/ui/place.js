// The address: what stands behind the #, and what it means. People type it, shorten it and get it from
// old links, so it is read generously.

import { lesson, parts } from '../content/curriculum.js';

const DEEP = ['atlas', 'errors', 'security', 'playground', 'shift'];

/**
 * #cache/2 is the third step of a lesson. #atlas-r2 is the room called atlas, opened at R2.
 * #part-far is a chapter on the page with all lessons.
 * @returns {{ key: string, room?: string, at?: string, step?: number }}
 */
export function placeOf(hash, rooms) {
  let id = hash.replace(/^#?\/*/, '').replace(/\/+$/, '');
  try {
    id = decodeURIComponent(id);
  } catch {
    // A lonely % is part of the name then.
  }
  id = id || 'home';
  // A night in a link is packed text, where a and A are different.
  const packed = /^playground-(.+)$/is.exec(id);
  if (packed) return { key: `playground-${packed[1]}`, room: 'playground', at: packed[1] };
  id = id.toLowerCase().replace(/^lessons\/(?=.)/, '');
  const [, name, step] = /^([a-z0-9-]+?)(?:\/(\d+))?$/.exec(id) ?? [];
  if (name && lesson(name)) return { key: `lesson ${name}`, room: 'lessons', at: name, step: step ? Number(step) : undefined };
  const [, part] = /^part-(.+)$/.exec(id) ?? [];
  if (part && parts.some((p) => p.id === part)) return { key: 'lessons', room: 'lessons', at: part };
  const [, room, at] = new RegExp(`^(${DEEP.join('|')})[-/](.+)$`).exec(id) ?? [];
  if (room) return { key: `${room}-${at}`, room, at };
  return Object.hasOwn(rooms, id) ? { key: id, room: id } : { key: id };
}
