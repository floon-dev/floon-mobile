// The invite open to a session the owner shares: its QR code to scan, the
// time it has left, its link to share or copy, and closing it.

import { useEffect, useState } from 'react';
import { Share, Text, View } from 'react-native';

import { cancelInvite } from '@/floon/actions';
import type { Invite } from '@/protocol';
import { Button } from '@/ui/kit/button';
import { useCopy } from '@/ui/kit/copy';
import { CheckIcon, CopyIcon, ShareIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { radius, space, type, useTheme } from '@/ui/kit/theme';
import { inviteLeft } from '@/ui/words';

import { QrCode } from './qr-code';

/** How big the invite's QR code is drawn. */
const QR_SIZE = 200;

/** How often the time an invite has left is worked out again. */
const TICK = 10_000;

export function InviteCard({ machine, invite }: { machine: string; invite: Invite }) {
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
        <View style={styles.action}>
          <Button
            kind="primary"
            icon={<ShareIcon color={theme.onPrimary} />}
            title="Share link"
            disabled={!link}
            onPress={() => link && void Share.share({ message: link })}
          />
        </View>
        <View style={styles.action}>
          <Button
            icon={copied ? <CheckIcon color={theme.text} size={18} /> : <CopyIcon color={theme.text} />}
            title={copied ? 'Copied' : 'Copy'}
            disabled={!link}
            onPress={() => link && void copy(link)}
          />
        </View>
      </View>
      <Button
        kind="plain"
        title="Close invite"
        onPress={() => attempt('The invite was not closed', () => cancelInvite(machine, invite.id))}
      />
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  invite: { alignItems: 'center', gap: space.m, paddingTop: space.s },
  qrWaiting: { width: QR_SIZE, height: QR_SIZE, borderRadius: radius.m, backgroundColor: theme.raised },
  caption: { ...type.footnote, color: theme.secondary },
  actions: { flexDirection: 'row', gap: space.s, alignSelf: 'stretch' },
  action: { flex: 1 },
}));
