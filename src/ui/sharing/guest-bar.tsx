// In place of the composer, while a guest reads a session someone shares:
// asking to write, then waiting for the owner to let them.

import { useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { askToWrite } from '@/floon/actions';
import { Button } from '@/ui/kit/button';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { space, type } from '@/ui/kit/theme';

interface Props {
  machine: string;
  pane: string;
  /** Whether the guest asked, and waits. */
  asked: boolean;
  /** Who writes now, if a guest does. */
  writer?: string;
}

export function GuestBar({ machine, pane, asked, writer }: Props) {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  // Pressed: floon tells it asked in a moment.
  const [asking, setAsking] = useState(false);
  if (asking && asked) setAsking(false);
  const ask = () => {
    setAsking(true);
    attempt('Your ask to write was not sent', () =>
      askToWrite(machine, pane).catch((error: unknown) => {
        setAsking(false);
        throw error;
      }),
    );
  };
  return (
    <View style={[styles.bar, { paddingBottom: bottom + space.s }]}>
      <Text style={styles.note} numberOfLines={1}>
        {asked ? 'Waiting for the owner' : writer ? `${writer} writes` : 'You read along'}
      </Text>
      <Button
        kind={asked ? 'secondary' : 'primary'}
        title={asked ? 'Asked…' : 'Ask to write'}
        onPress={ask}
        disabled={asked}
        loading={asking}
      />
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  bar: { gap: space.s, paddingHorizontal: space.m, paddingTop: space.s, backgroundColor: theme.background },
  note: { ...type.footnote, color: theme.secondary, textAlign: 'center' },
}));
