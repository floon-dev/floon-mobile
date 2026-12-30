// The rows settings are made of, as both platforms show them: grouped on a
// raised surface under a small heading, each a label with its value at the
// end, opening another screen or a choice when tapped.

import { createContext, type ReactNode, use } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Disclosure } from './icons';
import { SectionHeading } from './section-heading';
import { makeStyles } from './styles';
import { radius, space, type, useTheme } from './theme';

/**
 * A group's ground, corners and lines, for lists that draw its rows one by
 * one, as FlashList does, and so cannot wrap them in a `Group`.
 */
export const useGroupStyles = makeStyles((theme) => ({
  surface: { backgroundColor: theme.surface },
  raised: { backgroundColor: theme.raised },
  first: { borderTopLeftRadius: radius.m, borderTopRightRadius: radius.m },
  last: { borderBottomLeftRadius: radius.m, borderBottomRightRadius: radius.m },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: theme.separator },
}));

/** Whether rows are on a raised group, where pressed ones darken further. */
const OnRaised = createContext(false);

/** Rows grouped under a heading; `raised` on a surface such as a sheet's, to stand out from it. */
export function Group({ heading, raised, children }: { heading?: string; raised?: boolean; children: ReactNode }) {
  const styles = useStyles();
  const group = useGroupStyles();
  return (
    <View style={styles.section}>
      {heading ? <SectionHeading style={styles.heading}>{heading}</SectionHeading> : null}
      <View style={[raised ? group.raised : group.surface, group.first, group.last, styles.group]}>
        <OnRaised value={raised ?? false}>{children}</OnRaised>
      </View>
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
  const onRaised = use(OnRaised);
  return (
    <Pressable
      disabled={!onPress || disabled}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.row, pressed ? (onRaised ? styles.pressedOnRaised : styles.pressed) : null]}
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
  pressedOnRaised: { backgroundColor: theme.selected },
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
