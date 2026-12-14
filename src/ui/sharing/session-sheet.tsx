// What a guest does with a session someone shares with them: who is in
// it, giving writing back, and leaving.

import { router } from 'expo-router';
import { Alert, Text, View } from 'react-native';

import { giveBackWriting, leave } from '@/floon/actions';
import type { SharedSession } from '@/protocol';
import { Button } from '@/ui/kit/button';
import { WriteIcon } from '@/ui/kit/icons';
import { SectionHeading } from '@/ui/kit/section-heading';
import { Sheet } from '@/ui/kit/sheet';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { radius, space, type, useTheme } from '@/ui/kit/theme';
import { guestWords } from '@/ui/words';

interface Props {
  machine: string;
  /** What the owner's floon is called. */
  owner: string;
  session: SharedSession;
  open: boolean;
  onClose(): void;
}

export function SessionSheet({ machine, owner, session, open, onClose }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  const { pane } = session;
  const quit = () =>
    Alert.alert('Leave this session?', 'To come back, you need a new link.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () => {
          onClose();
          router.replace('/');
          attempt('Not left', () => leave(machine, pane));
        },
      },
    ]);
  return (
    <Sheet open={open} title={session.label} onClose={onClose}>
      <Text style={styles.from}>Shared from {owner}</Text>
      <View style={styles.people}>
        <SectionHeading style={styles.heading}>People</SectionHeading>
        <View style={styles.group}>
          {session.guests.map((guest, at) => (
            <View key={guest.person} style={[styles.guest, at === session.guests.length - 1 ? null : styles.line]}>
              <View style={[styles.presence, guest.online ? styles.online : styles.offline]} />
              <Text style={styles.name} numberOfLines={1}>
                {guest.you ? `${guest.name} (you)` : guest.name}
              </Text>
              {guest.writes ? <WriteIcon color={theme.primaryInk} size={13} /> : null}
              <Text style={styles.state}>{guestWords(guest)}</Text>
            </View>
          ))}
        </View>
      </View>
      {session.writes ? (
        <Button
          title="Give back writing"
          onPress={() => {
            onClose();
            attempt('Not given back', () => giveBackWriting(machine, pane));
          }}
        />
      ) : null}
      <Button kind="danger" title="Leave session" onPress={quit} />
    </Sheet>
  );
}

const useStyles = makeStyles((theme) => ({
  from: { ...type.footnote, color: theme.secondary },
  people: { gap: space.s, paddingVertical: space.s },
  heading: { paddingHorizontal: space.xs },
  group: { borderRadius: radius.m, backgroundColor: theme.raised, paddingHorizontal: space.m },
  guest: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 48 },
  line: { borderBottomWidth: 1, borderBottomColor: theme.separator },
  presence: { width: 8, height: 8, borderRadius: 4 },
  online: { backgroundColor: theme.done },
  offline: { backgroundColor: theme.secondary },
  name: { ...type.body, color: theme.text, flexShrink: 1 },
  state: { ...type.footnote, color: theme.secondary, marginLeft: 'auto' },
}));
