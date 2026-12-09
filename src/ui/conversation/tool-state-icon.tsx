// How a tool call went, as an icon.

import type { ToolState } from '@/protocol';
import { BanIcon, CheckIcon, CrossIcon, SpinnerIcon } from '@/ui/kit/icons';

const ICONS = { running: SpinnerIcon, done: CheckIcon, failed: CrossIcon, denied: BanIcon } as const;

/** Running, turning; or done, failed, or denied by the user. */
export function ToolStateIcon({ state, color, size = 14 }: { state: ToolState; color: string; size?: number }) {
  const Icon = ICONS[state];
  return <Icon color={color} size={size} />;
}
