// A guest of a session the owner shares, as the owner sees them: who they
// are, letting them write or taking it back, and removing them.

import { Alert } from 'react-native';

import { giveWriting, removeGuest, takeWriting } from '@/floon/actions';
import type { Guest } from '@/floon/hooks';
import type { PaneId } from '@/protocol';
import { Button } from '@/ui/kit/button';
import { CloseIcon } from '@/ui/kit/icons';
import { attempt } from '@/ui/kit/tell';
import { useTheme } from '@/ui/kit/theme';

import { PersonRow } from './person-row';

interface Props {
  machine: string;
  pane: PaneId;
  guest: Guest;
  /** The last of its group: no line under it. */
  last: boolean;
}

export function GuestRow({ machine, pane, guest, last }: Props) {
  const theme = useTheme();
  const { name, person, writes } = guest;
  const remove = () =>
    Alert.alert(`Remove ${name}?`, 'They leave the session. To come back, they need a new link.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => attempt(`${name} was not removed`, () => removeGuest(machine, pane, person)),
      },
    ]);
  const write = () =>
    writes
      ? attempt(`Writing was not taken back from ${name}`, () => takeWriting(machine, pane))
      : attempt(`Writing was not given to ${name}`, () => giveWriting(machine, pane, person));
  return (
    <PersonRow name={name} online={guest.online} writes={writes} last={last}>
      <Button kind="plain" compact title={writes ? 'Take back' : 'Let write'} onPress={write} />
      <Button
        kind="plain"
        compact
        title=""
        icon={<CloseIcon color={theme.secondary} size={16} />}
        accessibilityLabel={`Remove ${name}`}
        onPress={remove}
      />
    </PersonRow>
  );
}
