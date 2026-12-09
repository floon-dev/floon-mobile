// The rows settings are made of, as both platforms show them: grouped on a
// raised surface under a small heading, each a label with its value at the
// end, opening another screen or a choice when tapped.

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Disclosure } from './icons';
import { SectionHeading } from './section-heading';
import { makeStyles } from './styles';
import { radius, space, type, useTheme } from './theme';
import { LINK_WORDS } from '@/ui/words';

/**
 * A group's ground, corners and lines, for lists that draw its rows one by
 * one, as FlashList does, and so cannot wrap them in a `Group`.
 */
export const useGroupStyles = makeStyles((theme) => ({
  surface: { backgroundColor: theme.surface },
  first: { borderTopLeftRadius: radius.m, borderTopRightRadius: radius.m },
  last: { borderBottomLeftRadius: radius.m, borderBottomRightRadius: radius.m },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: theme.separator },
}));

export function Group({ heading, children }: { heading?: string; children: ReactNode }) {
  const styles = useStyles();
  const group = useGroupStyles();
  return (
    <View style={styles.section}>
      {heading ? <SectionHeading style={styles.heading}>{heading}</SectionHeading> : null}
      <View style={[group.surface, group.first, group.last, styles.group]}>{children}</View>
    </View>
  );
}

interface RowProps {
  label: string;
  /** How many lines the label takes at most. */
  lines?: number;
  icon?: ReactNode;
  /** What it is set to, or says, at the row's end. */
  value?: ReactNode;
  /** What is under the label. */
  detail?: string;
  onPress?(): void;
  /** Whether it opens another screen. */
  opens?: boolean;
  tint?: 'primary' | 'danger';
  disabled?: boolean;
  last?: boolean;
}

export function ListRow({ label, lines = 1, icon, value, detail, onPress, opens, tint, disabled, last }: RowProps) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <Pressable
      disabled={!onPress || disabled}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
    >
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <View style={[styles.body, last ? null : styles.line]}>
        <View style={styles.text}>
          <Text style={[styles.label, tint ? styles[tint] : null]} numberOfLines={lines}>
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
  heading: { paddingHorizontal: space.l },
  group: { overflow: 'hidden' },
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
