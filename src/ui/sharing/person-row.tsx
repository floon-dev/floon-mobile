// Someone in a shared session, as a row of a group: their initial with a
// dot while they are online, their name, and how they are in it; what can
// be done about them at its end.

import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { WriteIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type, useTheme } from '@/ui/kit/theme';
import { guestWords } from '@/ui/words';

interface Props {
  name: string;
  online: boolean;
  writes: boolean;
  /** The last of its group: no line under it. */
  last: boolean;
  /** What can be done about them, at the row's end. */
  children?: ReactNode;
}

export function PersonRow({ name, online, writes, last, children }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={[styles.row, last ? null : styles.line]}>
      <View style={styles.avatar}>
        <Text style={styles.initial}>{name.slice(0, 1).toUpperCase()}</Text>
        <View style={[styles.presence, online ? styles.online : styles.offline]} />
      </View>
      <View style={styles.who}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          {writes ? <WriteIcon color={theme.primaryInk} size={13} /> : null}
        </View>
        <Text style={styles.words}>{guestWords({ online, writes })}</Text>
      </View>
      {children}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 60, paddingHorizontal: space.l },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.separator },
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
  words: { ...type.footnote, color: theme.secondary },
}));
