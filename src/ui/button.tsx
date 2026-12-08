// The app's buttons: the primary action in the balloon's coral, the others
// quieter.

import * as Haptics from 'expo-haptics';
import { Platform, Pressable, Text } from 'react-native';

import { makeStyles } from './styles';
import { radius, space, type } from './theme';

interface Props {
  title: string;
  onPress(): void;
  kind?: 'primary' | 'secondary' | 'plain' | 'danger';
  disabled?: boolean;
}

export function Button({ title, onPress, kind = 'secondary', disabled }: Props) {
  const styles = useStyles();
  const press = () => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [styles.button, styles[kind], pressed || disabled ? styles.pressed : null]}
    >
      <Text style={[styles.text, styles[`${kind}Text`]]}>{title}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  button: { borderRadius: radius.m, paddingVertical: space.m + 2, paddingHorizontal: space.xl, alignItems: 'center' },
  primary: { backgroundColor: theme.primary },
  secondary: { backgroundColor: theme.raised },
  plain: { backgroundColor: 'transparent' },
  danger: { backgroundColor: 'transparent' },
  pressed: { opacity: 0.6 },
  text: { ...type.callout, fontWeight: '600' },
  primaryText: { color: theme.onPrimary },
  secondaryText: { color: theme.text },
  plainText: { color: theme.primaryInk },
  dangerText: { color: theme.danger },
}));
