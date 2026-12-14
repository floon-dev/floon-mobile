// What a guest does with a session someone shares with them: who is in
// it, giving writing back, and leaving.

import { router } from 'expo-router';
import { Alert, Text } from 'react-native';

import { giveBackWriting, leave } from '@/floon/actions';
import type { SharedSession } from '@/protocol';
import { Button } from '@/ui/kit/button';
import { Group } from '@/ui/kit/list';
import { Sheet } from '@/ui/kit/sheet';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { type } from '@/ui/kit/theme';

import { PersonRow } from './person-row';

interface Props {
  machine: string;
  /** What the owner's machine is called. */
  owner: string;
  session: SharedSession;
  open: boolean;
  onClose(): void;
}

export function SessionSheet({ machine, owner, session, open, onClose }: Props) {
  const styles = useStyles();
  const { pane, label } = session;
  const quit = () =>
    Alert.alert('Leave this session?', 'To come back, you need a new link.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () => {
          onClose();
          router.replace('/');
          attempt(`${label} on ${owner} was not left`, () => leave(machine, pane));
        },
      },
    ]);
  return (
    <Sheet open={open} title={label} onClose={onClose}>
      <Text style={styles.from}>Shared from {owner}</Text>
      <Group heading="People" raised>
        {session.guests.map((guest, at) => (
          <PersonRow
            key={guest.person}
            name={guest.you ? `${guest.name} (you)` : guest.name}
            online={guest.online}
            writes={guest.writes}
            last={at === session.guests.length - 1}
          />
        ))}
      </Group>
      {session.writes ? (
        <Button
          title="Give back writing"
          onPress={() => {
            onClose();
            attempt(`Writing was not given back to ${owner}`, () => giveBackWriting(machine, pane));
          }}
        />
      ) : null}
      <Button kind="danger" title="Leave session" onPress={quit} />
    </Sheet>
  );
}

const useStyles = makeStyles((theme) => ({ from: { ...type.footnote, color: theme.secondary } }));
