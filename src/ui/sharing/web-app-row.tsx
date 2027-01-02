// Whether the guests of a session may open the project's web app, with a
// switch: shown as switched until floon says how it is.

import { useState } from 'react';

import { shareWebApp } from '@/floon/actions';
import type { PaneId } from '@/protocol';
import { Group, ListRow } from '@/ui/kit/list';
import { attempt } from '@/ui/kit/tell';
import { Toggle } from '@/ui/kit/toggle';

export function WebAppRow({ machine, pane, shared }: { machine: string; pane: PaneId; shared: boolean }) {
  // Switched here: shown so until floon says how it is.
  const [chosen, setChosen] = useState<boolean>();
  if (chosen === shared) setChosen(undefined);
  const on = chosen ?? shared;
  const toggle = (next: boolean) => {
    setChosen(next);
    attempt(next ? 'The web app was not shared' : 'The web app is still shared', () =>
      shareWebApp(machine, pane, next).catch((error: unknown) => {
        setChosen(undefined);
        throw error;
      }),
    );
  };
  return (
    <Group raised>
      <ListRow
        label="Share the web app"
        detail={on ? 'They use it as you, with your data.' : 'Only the session is shared.'}
        value={<Toggle label="Share the web app" on={on} onChange={toggle} />}
        last
      />
    </Group>
  );
}
