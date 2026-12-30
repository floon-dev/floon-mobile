// One of the choices in a sheet: its name, what marks it before, and a
// check on the one chosen, whose name takes the check's color too.

import type { ReactNode } from 'react';
import { Pressable, Text } from 'react-native';

import { CheckIcon } from './icons';
import { makeStyles } from './styles';
import { radius, space, type, useTheme } from './theme';

interface Props {
  label: string;
  chosen: boolean;
  onChoose(): void;
  /** Before the name, e.g. a project's color. */
  leading?: ReactNode;
}

export function ChoiceRow({ label, chosen, onChoose, leading }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <Pressable
      onPress={onChoose}
      accessibilityRole="radio"
      accessibilityState={{ selected: chosen }}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
    >
      {leading}
      <Text style={[styles.label, chosen ? styles.chosen : null]} numberOfLines={1}>
        {label}
      </Text>
      {chosen ? <CheckIcon color={theme.primaryInk} /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    minHeight: 52,
    paddingHorizontal: space.s,
    borderRadius: radius.m,
  },
  pressed: { backgroundColor: theme.raised },
  label: { ...type.body, color: theme.text, flex: 1 },
  chosen: { color: theme.primaryInk },
}));
