// Above a web app: the servers its pages reached for that the project
// does not allow yet, each to allow with a tap.

import { Pressable, Text, View } from 'react-native';

import { allowOrigin } from '@/floon/actions';
import { tap } from '@/ui/kit/haptics';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { PRESSED_OPACITY, space, type } from '@/ui/kit/theme';

/** `origins` that `project`'s web app on `machine` reached for, with Allow. */
export function RefusedOrigins({ machine, project, origins }: { machine: string; project: string; origins: string[] }) {
  const styles = useStyles();
  return origins.map((origin) => (
    <View key={origin} style={styles.row}>
      <Text style={styles.text} numberOfLines={2}>
        The page tried to reach {origin}, which this project does not allow.
      </Text>
      <Pressable
        accessibilityRole="button"
        hitSlop={8}
        onPress={() => {
          tap();
          attempt(`${origin} was not allowed`, () => allowOrigin(machine, project, origin));
        }}
        style={({ pressed }) => (pressed ? styles.pressed : null)}
      >
        <Text style={styles.allow}>Allow</Text>
      </Pressable>
    </View>
  ));
}

const useStyles = makeStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.s,
    backgroundColor: theme.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.separator,
  },
  text: { ...type.footnote, color: theme.text, flex: 1 },
  allow: { ...type.callout, fontWeight: '600', color: theme.primaryInk },
  pressed: { opacity: PRESSED_OPACITY },
}));
