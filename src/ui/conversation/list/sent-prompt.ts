// A prompt sent from this screen shows at the top of the list, with the
// reply coming in below it, as chat apps have it: the list keeps room under
// the reply while it is shorter than the screen, and holds still rather
// than following it down until the user scrolls.

import type { AnchoredEndSpaceConfig } from '@legendapp/list/react-native';
import { useCallback, useMemo, useRef, useState } from 'react';

import { space } from '@/ui/kit/theme';

import type { Row } from './rows';

/** How far below the list's top the sent prompt stops. */
const PROMPT_TOP = space.l;

/**
 * How far the sent prompt's row starts above its bubble: the space before
 * a prompt is part of its row.
 */
const PROMPT_SPACE = space.xxl;

export interface SentPrompt {
  /** The room that keeps the sent prompt at the top, while there is one. */
  anchoredEndSpace: AnchoredEndSpaceConfig | undefined;
  /** Whether the list is on its way to the sent prompt: it is not away from the latest, it goes there. */
  arriving: boolean;
  /** The user takes the list over: it is on its way nowhere. */
  stop(): void;
}

/**
 * `sent` counts the prompts sent from this screen. The first prompt that
 * shows after it changed is the one sent: it moves to the top once the list
 * knows how tall it and the rows after it are.
 */
export function useSentPrompt(
  /** Scrolls to the list's end, where the room keeps the prompt at the top. */
  toEnd: (closeKeyboard: boolean) => Promise<void>,
  items: Row[],
  sent: number,
  hold: () => void,
): SentPrompt {
  // A prompt the agent has yet to take is the one sent too: it shows at once.
  const lastPrompt = items.findLast((item) => item.type === 'prompt' || item.type === 'waiting')?.id;
  // The last prompt when one was sent: the next to show is the one sent.
  const [awaited, setAwaited] = useState({ sent, after: lastPrompt });
  const [anchor, setAnchor] = useState<string>();
  const [arriving, setArriving] = useState(false);
  // The prompt the list moved to the top: it moves there once.
  const shown = useRef<string>(undefined);
  if (awaited.sent !== sent) {
    // Sent: the list holds still from now, rather than following "Working…"
    // and the prompt to its end, then scrolling back to the prompt.
    setAwaited({ sent, after: lastPrompt });
    hold();
    setArriving(true);
  } else if (sent > 0 && lastPrompt !== undefined && lastPrompt !== awaited.after && lastPrompt !== anchor) {
    // It shows: to the top, even if the user scrolled meanwhile.
    setAwaited({ sent, after: lastPrompt });
    setAnchor(lastPrompt);
    hold();
    setArriving(true);
  }

  const anchorIndex = anchor === undefined ? -1 : items.findIndex((item) => item.id === anchor);
  const anchoredEndSpace = useMemo<AnchoredEndSpaceConfig | undefined>(
    () =>
      anchorIndex < 0
        ? undefined
        : {
            anchorIndex,
            anchorOffset: PROMPT_TOP - PROMPT_SPACE,
            onReady: ({ anchorKey }) => {
              if (anchorKey === undefined || shown.current === anchorKey) return;
              shown.current = anchorKey;
              void toEnd(true).finally(() => setArriving(false));
            },
          },
    [anchorIndex, toEnd],
  );
  const stop = useCallback(() => setArriving(false), []);
  return { anchoredEndSpace, arriving, stop };
}
