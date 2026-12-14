// The header's button to the people of a session: how many are in it, and
// a dot while someone asks for something there.

import { Pressable, Text, View } from 'react-native';

import { tap } from '@/ui/kit/haptics';
import { PeopleIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { PRESSED_OPACITY, space, type, useTheme } from '@/ui/kit/theme';

interface Props {
  /** How many are in the session besides the owner. */
  people: number;
  /** Whether someone asks for something there. */
  asking?: boolean;
  onPress(): void;
}

export function PeopleButton({ people, asking, onPress }: Props) {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={people > 0 ? `People, ${people}` : 'Share'}
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.button, pressed ? styles.pressed : null]}
    >
      <PeopleIcon color={theme.text} size={22} />
      {people > 0 ? <Text style={styles.count}>{people}</Text> : null}
      {asking ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  button: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: space.m, paddingVertical: space.s },
  pressed: { opacity: PRESSED_OPACITY },
  count: { ...type.callout, fontWeight: '600', color: theme.text },
  dot: {
    position: 'absolute',
    top: space.s - 2,
    right: space.m - 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.needs,
  },
}));
