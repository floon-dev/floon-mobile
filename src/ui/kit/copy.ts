// Copying text, as the app does everywhere: to the clipboard with a tap
// felt, and a mark of it shown a moment.

import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';

import { tap } from './haptics';

/** How long the mark shows that it was copied. */
const SHOWN_FOR = 1500;

/** Whether it was just copied, and the function that copies. */
export function useCopy(): [boolean, (text: string) => Promise<void>] {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async (text: string) => {
    await Clipboard.setStringAsync(text);
    tap();
    setCopied(true);
  };
  return [copied, copy];
}
