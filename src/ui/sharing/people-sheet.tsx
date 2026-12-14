// The people of a session the owner shares, in a sheet: who asks, who is
// in it and who writes, whether they may open the web app, the invite
// open with its code and link, and stopping it all.

import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { share, stopSharing } from '@/floon/actions';
import { useAsksOn, useSharedPane } from '@/floon/hooks';
import type { PaneId } from '@/protocol';
import { Button } from '@/ui/kit/button';
import { Group } from '@/ui/kit/list';
import { Sheet } from '@/ui/kit/sheet';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { space, type } from '@/ui/kit/theme';

import { AskCard } from './ask-card';
import { GuestRow } from './guest-row';
import { InviteCard } from './invite-card';
import { WebAppRow } from './web-app-row';

interface Props {
  machine: string;
  pane: PaneId;
  /** What the session is called. */
  label: string;
  open: boolean;
  onClose(): void;
}

export function PeopleSheet({ machine, pane, label, open, onClose }: Props) {
  const styles = useStyles();
  const { guests, invite, shared, webApp } = useSharedPane(machine, pane);
  const asks = useAsksOn(machine, pane);
  // Asked for an invite: floon makes its link in a moment.
  const [inviting, setInviting] = useState(false);
  if (inviting && invite) setInviting(false);
  const makeInvite = () => {
    setInviting(true);
    attempt('No invite was made', () =>
      share(machine, pane).catch((error: unknown) => {
        setInviting(false);
        throw error;
      }),
    );
  };
  const stop = () =>
    Alert.alert('Stop sharing?', 'Everyone leaves the session, and its link stops working.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Stop sharing',
        style: 'destructive',
        onPress: () => {
          onClose();
          attempt(`${label} is still shared`, () => stopSharing(machine, pane));
        },
      },
    ]);
  return (
    <Sheet open={open} title={label} onClose={onClose}>
      {asks.map((ask) => (
        <AskCard key={ask.id} ask={ask} raised />
      ))}
      {guests.length > 0 ? (
        <Group heading="People" raised>
          {guests.map((guest, at) => (
            <GuestRow key={guest.person} machine={machine} pane={pane} guest={guest} last={at === guests.length - 1} />
          ))}
        </Group>
      ) : null}
      {webApp !== undefined ? <WebAppRow machine={machine} pane={pane} shared={webApp} /> : null}
      {invite ? (
        <InviteCard machine={machine} invite={invite} />
      ) : (
        <View style={styles.start}>
          {shared ? null : <Text style={styles.intro}>Work in this session with others. They join with a link.</Text>}
          <Button
            kind={shared ? 'secondary' : 'primary'}
            title={shared ? 'Invite someone else' : 'Invite'}
            onPress={makeInvite}
            loading={inviting}
          />
        </View>
      )}
      {shared ? <Button kind="danger" title="Stop sharing" onPress={stop} /> : null}
    </Sheet>
  );
}

const useStyles = makeStyles((theme) => ({
  start: { gap: space.m, paddingVertical: space.s },
  intro: { ...type.callout, color: theme.secondary },
}));
