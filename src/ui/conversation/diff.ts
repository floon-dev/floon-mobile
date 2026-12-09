// What a diff view needs that floon's diff does not say as JavaScript
// does: floon marks changed words by byte ranges of UTF-8, strings count
// in UTF-16. Pure, so that it is tested in Node.

import type { FileChange } from '@/protocol';

/** A run of a line's text, changed or not. */
export interface Segment {
  text: string;
  changed: boolean;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** `text` cut where `changed`, byte ranges of its UTF-8, start and end. */
export function segments(text: string, changed: readonly (readonly [number, number])[] = []): Segment[] {
  if (changed.length === 0) return [{ text, changed: false }];
  const bytes = encoder.encode(text);
  const runs: Segment[] = [];
  let at = 0;
  const add = (end: number, isChanged: boolean) => {
    const until = Math.min(Math.max(end, at), bytes.length);
    if (until > at) runs.push({ text: decoder.decode(bytes.subarray(at, until)), changed: isChanged });
    at = until;
  };
  for (const [start, end] of changed) {
    add(start, false);
    add(end, true);
  }
  add(bytes.length, false);
  return runs;
}

/** All that `changes` added and removed. */
export function totals(changes: (FileChange | null | undefined)[]): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const change of changes) {
    added += change?.added ?? 0;
    removed += change?.removed ?? 0;
  }
  return { added, removed };
}
