// Reading the paired floons as kept, entry by entry: what does not fit, of
// an earlier version or damaged, is left out, and the rest still connect.
// Apart from the store, so that it is tested in Node.

import type { SavedFloon } from './saved';

/** The paired floons in `text`, as kept: those that are whole. */
export function readSaved(text: string): SavedFloon[] {
  let read: unknown;
  try {
    read = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(read)) return [];
  return read.flatMap((entry: unknown) => {
    const floon = whole(entry);
    return floon ? [floon] : [];
  });
}

function whole(entry: unknown): SavedFloon | undefined {
  if (typeof entry !== 'object' || entry === null) return undefined;
  const { key, relay, name, paired, label, guest, leaving, leftAll } = entry as Record<string, unknown>;
  if (typeof key !== 'string' || !key || typeof relay !== 'string' || !relay) return undefined;
  return {
    key,
    relay,
    name: typeof name === 'string' && name ? name : 'Machine',
    paired: typeof paired === 'number' ? paired : 0,
    ...(typeof label === 'string' && label ? { label } : {}),
    ...(guest === true ? { guest } : {}),
    ...(Array.isArray(leaving) && leaving.length > 0 && leaving.every((pane) => typeof pane === 'string')
      ? { leaving: leaving as string[], ...(leftAll === true ? { leftAll } : {}) }
      : {}),
  };
}
