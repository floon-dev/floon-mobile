// The rows settings are made of, as both platforms show them: grouped on a
// raised surface under a small heading, each a label with its value at the
// end, opening another screen or a choice when tapped.

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Disclosure } from './icons';
import { makeStyles } from './styles';
import { radius, space, type, useTheme } from './theme';

export function Group({ heading, children }: { heading?: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      {heading ? <Text style={styles.heading}>{heading}</Text> : null}
      <View style={styles.group}>{children}</View>
    </View>
  );
}

interface RowProps {
  label: string;
  icon?: ReactNode;
  /** What it is set to, or says, at the row's end. */
  value?: ReactNode;
  /** What is under the label. */
  detail?: string;
  onPress?(): void;
  /** Whether it opens another screen. */
  opens?: boolean;
  tint?: 'primary' | 'danger';
  last?: boolean;
}

export function ListRow({ label, icon, value, detail, onPress, opens, tint, last }: RowProps) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
    >
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <View style={[styles.body, last ? null : styles.line]}>
        <View style={styles.text}>
          <Text style={[styles.label, tint ? styles[tint] : null]} numberOfLines={1}>
            {label}
          </Text>
          {detail ? (
            <Text style={styles.detail} numberOfLines={2}>
              {detail}
            </Text>
          ) : null}
        </View>
        {typeof value === 'string' ? (
          <Text style={styles.value} numberOfLines={1}>
            {value}
          </Text>
        ) : (
          value
        )}
        {opens ? <Disclosure color={theme.secondary} /> : null}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  section: { gap: space.s },
  heading: {
    ...type.footnote,
    fontWeight: '600',
    color: theme.secondary,
    paddingHorizontal: space.l,
  },
  group: { backgroundColor: theme.surface, borderRadius: radius.m, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.l, minHeight: 52 },
  pressed: { backgroundColor: theme.raised },
  icon: { width: 22, alignItems: 'center', marginRight: space.m },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    minHeight: 52,
    paddingRight: space.l,
    paddingVertical: space.s,
  },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.separator },
  text: { flex: 1, gap: 2 },
  label: { ...type.body, color: theme.text },
  primary: { color: theme.primaryInk, fontWeight: '500' },
  danger: { color: theme.danger, fontWeight: '500' },
  detail: { ...type.footnote, color: theme.secondary },
  value: { ...type.callout, color: theme.secondary, flexShrink: 1, maxWidth: '60%' },
}));

const LINK_WORDS = { open: 'Connected', connecting: 'Connecting…', offline: 'Offline' } as const;

/** How the app is connected to a floon: a dot and a word. */
export function LinkState({ link }: { link: keyof typeof LINK_WORDS }) {
  const styles = useLinkStyles();
  const theme = useTheme();
  const color = link === 'open' ? theme.done : link === 'connecting' ? theme.working : theme.secondary;
  return (
    <View style={styles.state}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.word, { color: link === 'open' ? theme.secondary : color }]}>{LINK_WORDS[link]}</Text>
    </View>
  );
}

const useLinkStyles = makeStyles(() => ({
  state: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  word: { ...type.callout },
}));
