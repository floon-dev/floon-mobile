// Whether the guests of a session may open the project's web app, with a
// switch: shown as switched until floon says how it is.

import { useState } from 'react';
import { Switch } from 'react-native';

import { shareWebApp } from '@/floon/actions';
import type { PaneId } from '@/protocol';
import { Group, ListRow } from '@/ui/kit/list';
import { attempt } from '@/ui/kit/tell';
import { useTheme } from '@/ui/kit/theme';

export function WebAppRow({ machine, pane, shared }: { machine: string; pane: PaneId; shared: boolean }) {
  const theme = useTheme();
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
        value={
          <Switch
            accessibilityLabel="Share the web app"
            value={on}
            onValueChange={toggle}
            trackColor={{ true: theme.primary, false: theme.separator }}
            thumbColor={theme.surface}
          />
        }
        last
      />
    </Group>
  );
}
