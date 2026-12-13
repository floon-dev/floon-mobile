// The app's buttons: the primary action in the balloon's coral, the others
// quieter. All the same height, wide enough for a thumb.

import { ActivityIndicator, Pressable, Text } from 'react-native';

import { tap } from './haptics';
import { makeStyles } from './styles';
import { PRESSED_OPACITY, radius, space, type, useTheme } from './theme';

/** How tall every button is. */
export const BUTTON_HEIGHT = 52;

interface Props {
  title: string;
  onPress(): void;
  kind?: 'primary' | 'secondary' | 'plain' | 'danger';
  disabled?: boolean;
  /** What it does is under way: a spinner before the title, and no second press. */
  loading?: boolean;
}

export function Button({ title, onPress, kind = 'secondary', disabled, loading }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  const press = () => {
    tap();
    onPress();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled || loading}
      onPress={press}
      style={({ pressed }) => [styles.button, styles[kind], pressed || disabled || loading ? styles.pressed : null]}
    >
      {loading ? <ActivityIndicator color={kind === 'primary' ? theme.onPrimary : theme.secondary} /> : null}
      <Text style={[styles.text, styles[`${kind}Text`]]}>{title}</Text>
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
  primary: { backgroundColor: theme.primary },
  secondary: { backgroundColor: theme.raised },
  plain: { backgroundColor: 'transparent' },
  danger: { backgroundColor: 'transparent' },
  pressed: { opacity: PRESSED_OPACITY },
  text: { ...type.body, fontWeight: '600' },
  primaryText: { color: theme.onPrimary },
  secondaryText: { color: theme.text },
  plainText: { color: theme.primaryInk },
  dangerText: { color: theme.danger },
}));
