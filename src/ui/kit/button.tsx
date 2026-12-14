// The app's buttons: the primary action in the balloon's coral, the others
// quieter. All the same height, wide enough for a thumb; compact ones sit
// in a row beside what they act on.

import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { tap } from './haptics';
import { makeStyles } from './styles';
import { DISABLED_OPACITY, PRESSED_OPACITY, radius, space, type, useTheme } from './theme';

/** How tall every button is. */
export const BUTTON_HEIGHT = 52;

/** How tall a compact button is: its touch reaches further, by `hitSlop`. */
const COMPACT_HEIGHT = 32;

interface Props {
  /** What it says; empty for an icon alone, which `accessibilityLabel` names. */
  title: string;
  onPress(): void;
  kind?: 'primary' | 'secondary' | 'plain' | 'danger';
  /** Drawn before the title, in the title's color. */
  icon?: ReactNode;
  /** Small, in a row beside what it acts on, rather than across the screen. */
  compact?: boolean;
  disabled?: boolean;
  /** What it does is under way: a spinner before the title, and no second press. */
  loading?: boolean;
  accessibilityLabel?: string;
}

export function Button({
  title,
  onPress,
  kind = 'secondary',
  icon,
  compact,
  disabled,
  loading,
  accessibilityLabel,
}: Props) {
  const styles = useStyles();
  const theme = useTheme();
  const press = () => {
    tap();
    onPress();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled || loading}
      onPress={press}
      hitSlop={compact ? (BUTTON_HEIGHT - COMPACT_HEIGHT) / 2 : undefined}
      style={({ pressed }) => [
        styles.button,
        compact ? styles.compact : null,
        styles[kind],
        disabled ? styles.disabled : pressed || loading ? styles.pressed : null,
      ]}
    >
      {loading ? <ActivityIndicator color={kind === 'primary' ? theme.onPrimary : theme.secondary} /> : icon}
      {title ? (
        <Text style={[styles.text, compact ? styles.compactText : null, styles[`${kind}Text`]]}>{title}</Text>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
    minHeight: BUTTON_HEIGHT,
    paddingHorizontal: space.xl,
    borderRadius: radius.l,
  },
  compact: { minHeight: COMPACT_HEIGHT, paddingHorizontal: space.m, gap: space.xs, borderRadius: radius.pill },
  primary: { backgroundColor: theme.primary },
  secondary: { backgroundColor: theme.raised },
  plain: { backgroundColor: 'transparent' },
  danger: { backgroundColor: 'transparent' },
  pressed: { opacity: PRESSED_OPACITY },
  disabled: { opacity: DISABLED_OPACITY },
  text: { ...type.body, fontWeight: '600' },
  compactText: { ...type.footnote, fontWeight: '600' },
  primaryText: { color: theme.onPrimary },
  secondaryText: { color: theme.text },
  plainText: { color: theme.primaryInk },
  dangerText: { color: theme.danger },
}));
