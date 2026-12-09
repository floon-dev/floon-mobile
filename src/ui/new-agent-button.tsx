// Starting an agent: the button at the top of the side panel and of the
// overview. It starts on the floon given, else the first connected; the
// screen it opens chooses the one last started on.

import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';

import { useFloonList } from '@/floon/hooks';

import { PlusIcon } from './icons';
import { makeStyles } from './styles';
import { radius, space, type, useTheme } from './theme';

export function NewAgentButton({ near, onPress }: { near?: string; onPress?(): void }) {
  const styles = useStyles();
  const theme = useTheme();
  const connected = useFloonList().filter((floon) => floon.state.link === 'open');
  const startOn = connected.find((floon) => floon.id === near) ?? connected[0];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !startOn }}
      disabled={!startOn}
      onPress={() => {
        if (!startOn) return;
        onPress?.();
        router.push({ pathname: '/new/[floon]', params: { floon: startOn.id, pick: '1' } });
      }}
      style={({ pressed }) => [styles.new, pressed ? styles.pressed : null, startOn ? null : styles.disabled]}
    >
      <PlusIcon color={theme.primaryInk} size={20} />
      <Text style={styles.text}>New agent</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  new: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    minHeight: 48,
    borderRadius: radius.m,
    backgroundColor: theme.surface,
  },
  pressed: { backgroundColor: theme.raised },
  disabled: { opacity: 0.5 },
  text: { ...type.body, fontWeight: '600', color: theme.primaryInk },
}));
