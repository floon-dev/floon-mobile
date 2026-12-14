// The people of a session the owner shares, in a sheet: who asks, who is
// in it and who writes, whether they may open the web app, the invite
// open with its code and link, and stopping it all.

import { type ReactNode, useEffect, useState } from 'react';
import { Alert, Pressable, Share, Switch, Text, View } from 'react-native';

import { cancelInvite, giveWriting, removeGuest, share, shareWebApp, stopSharing, takeWriting } from '@/floon/actions';
import { type Guest, useAsks, useSharedPane } from '@/floon/hooks';
import type { Invite, PaneId } from '@/protocol';
import { Button } from '@/ui/kit/button';
import { useCopy } from '@/ui/kit/copy';
import { CheckIcon, CloseIcon, CopyIcon, ShareIcon, WriteIcon } from '@/ui/kit/icons';
import { SectionHeading } from '@/ui/kit/section-heading';
import { Sheet } from '@/ui/kit/sheet';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { PRESSED_OPACITY, radius, space, type, useTheme } from '@/ui/kit/theme';
import { guestWords, inviteLeft } from '@/ui/words';

import { AskCard } from './ask-card';
import { QrCode } from './qr-code';

interface Props {
  machine: string;
  pane: PaneId;
  /** What the session is called. */
  label: string;
  open: boolean;
  onClose(): void;
}

/** How big the invite's QR code is drawn. */
const QR_SIZE = 200;

export function PeopleSheet({ machine, pane, label, open, onClose }: Props) {
  const styles = useStyles();
  const { guests, invite, shared, webApp } = useSharedPane(machine, pane);
  const asks = useAsks().filter((ask) => ask.machine === machine && ask.pane === pane);
  // Asked for an invite: floon makes its link in a moment.
  const [inviting, setInviting] = useState(false);
  if (inviting && invite) setInviting(false);
  const makeInvite = () => {
    setInviting(true);
    attempt('No invite made', () =>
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
          attempt('Still shared', () => stopSharing(machine, pane));
        },
      },
    ]);
  return (
    <Sheet open={open} title={label} onClose={onClose}>
      {asks.map((ask) => (
        <AskCard key={ask.id} ask={ask} raised />
      ))}
      {guests.length > 0 ? (
        <View style={styles.people}>
          <SectionHeading style={styles.heading}>People</SectionHeading>
          <View style={styles.group}>
            {guests.map((guest, at) => (
              <GuestRow
                key={guest.person}
                machine={machine}
                pane={pane}
                guest={guest}
                last={at === guests.length - 1}
              />
            ))}
          </View>
        </View>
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

/** How often the time an invite has left is worked out again. */
const TICK = 10_000;

function InviteCard({ machine, invite }: { machine: string; invite: Invite }) {
  const styles = useStyles();
  const theme = useTheme();
  const [copied, copy] = useCopy();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK);
    return () => clearInterval(timer);
  }, []);
  const { link } = invite;
  return (
    <View style={styles.invite}>
      {link ? <QrCode text={link} size={QR_SIZE} /> : <View style={styles.qrWaiting} />}
      <Text style={styles.caption}>
        {link ? `Scan to join · ${inviteLeft(invite.until, now)}` : 'Making the link…'}
      </Text>
      <View style={styles.actions}>
        <Pill
          icon={<ShareIcon color={theme.onPrimary} />}
          title="Share link"
          primary
          disabled={!link}
          onPress={() => link && void Share.share({ message: link })}
        />
        <Pill
          icon={copied ? <CheckIcon color={theme.text} size={18} /> : <CopyIcon color={theme.text} />}
          title={copied ? 'Copied' : 'Copy'}
          disabled={!link}
          onPress={() => link && void copy(link)}
        />
      </View>
      <Button
        kind="plain"
        title="Close invite"
        onPress={() => attempt('Still open', () => cancelInvite(machine, invite.id))}
      />
    </View>
  );
}

interface PillProps {
  icon: ReactNode;
  title: string;
  primary?: boolean;
  disabled?: boolean;
  onPress(): void;
}

function Pill({ icon, title, primary, disabled, onPress }: PillProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        primary ? styles.pillPrimary : null,
        pressed || disabled ? styles.pressed : null,
      ]}
    >
      {icon}
      <Text style={[styles.pillText, primary ? styles.pillTextPrimary : null]}>{title}</Text>
    </Pressable>
  );
}

/** Whether the guests may open the project's web app, with a switch. */
function WebAppRow({ machine, pane, shared }: { machine: string; pane: PaneId; shared: boolean }) {
  const styles = useStyles();
  const theme = useTheme();
  // Switched here: shown so until floon says how it is.
  const [chosen, setChosen] = useState<boolean>();
  if (chosen === shared) setChosen(undefined);
  const on = chosen ?? shared;
  const toggle = (next: boolean) => {
    setChosen(next);
    attempt(next ? 'Web app not shared' : 'Web app still shared', () =>
      shareWebApp(machine, pane, next).catch((error: unknown) => {
        setChosen(undefined);
        throw error;
      }),
    );
  };
  return (
    <View style={styles.webApp}>
      <View style={styles.who}>
        <Text style={styles.name}>Share the web app</Text>
        <Text style={styles.caption}>{on ? 'They use it as you, with your data.' : 'Only the session is shared.'}</Text>
      </View>
      <Switch
        accessibilityLabel="Share the web app"
        value={on}
        onValueChange={toggle}
        trackColor={{ true: theme.primary, false: theme.separator }}
        thumbColor={theme.surface}
      />
    </View>
  );
}

function GuestRow({ machine, pane, guest, last }: { machine: string; pane: PaneId; guest: Guest; last: boolean }) {
  const styles = useStyles();
  const theme = useTheme();
  const remove = () =>
    Alert.alert(`Remove ${guest.name}?`, 'They leave the session. To come back, they need a new link.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => attempt(`${guest.name} was not removed`, () => removeGuest(machine, pane, guest.person)),
      },
    ]);
  const write = () =>
    guest.writes
      ? attempt('Not taken back', () => takeWriting(machine, pane))
      : attempt('Not given', () => giveWriting(machine, pane, guest.person));
  return (
    <View style={[styles.guest, last ? null : styles.line]}>
      <View style={styles.avatar}>
        <Text style={styles.initial}>{guest.name.slice(0, 1).toUpperCase()}</Text>
        <View style={[styles.presence, guest.online ? styles.online : styles.offline]} />
      </View>
      <View style={styles.who}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {guest.name}
          </Text>
          {guest.writes ? <WriteIcon color={theme.primaryInk} size={13} /> : null}
        </View>
        <Text style={styles.caption}>{guestWords(guest)}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={write}
        hitSlop={6}
        style={({ pressed }) => [styles.small, pressed ? styles.pressed : null]}
      >
        <Text style={styles.smallText}>{guest.writes ? 'Take back' : 'Let write'}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${guest.name}`}
        onPress={remove}
        hitSlop={8}
        style={({ pressed }) => [styles.remove, pressed ? styles.pressed : null]}
      >
        <CloseIcon color={theme.secondary} size={16} />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  start: { gap: space.m, paddingVertical: space.s },
  intro: { ...type.callout, color: theme.secondary },
  invite: { alignItems: 'center', gap: space.m, paddingTop: space.s },
  qrWaiting: { width: QR_SIZE, height: QR_SIZE, borderRadius: radius.m, backgroundColor: theme.raised },
  caption: { ...type.footnote, color: theme.secondary },
  actions: { flexDirection: 'row', gap: space.s, alignSelf: 'stretch' },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
    minHeight: 48,
    borderRadius: radius.pill,
    backgroundColor: theme.raised,
  },
  pillPrimary: { backgroundColor: theme.primary },
  pillText: { ...type.body, fontWeight: '600', color: theme.text },
  pillTextPrimary: { color: theme.onPrimary },
  pressed: { opacity: PRESSED_OPACITY },
  people: { gap: space.s, paddingTop: space.s },
  heading: { paddingHorizontal: space.xs },
  group: { borderRadius: radius.m, backgroundColor: theme.raised, paddingHorizontal: space.m },
  guest: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 60 },
  line: { borderBottomWidth: 1, borderBottomColor: theme.separator },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.surface,
  },
  initial: { ...type.callout, fontWeight: '700', color: theme.text },
  presence: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.raised,
  },
  online: { backgroundColor: theme.done },
  offline: { backgroundColor: theme.secondary },
  who: { flex: 1, gap: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  name: { ...type.body, fontWeight: '500', color: theme.text, flexShrink: 1 },
  small: {
    paddingHorizontal: space.m,
    paddingVertical: space.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: theme.surface,
  },
  smallText: { ...type.footnote, fontWeight: '600', color: theme.primaryInk },
  remove: { padding: space.xs },
  webApp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    minHeight: 60,
    borderRadius: radius.m,
    backgroundColor: theme.raised,
    paddingHorizontal: space.m,
  },
}));
