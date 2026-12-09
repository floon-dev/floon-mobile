// How the app is connected to a machine, as a value in a row.

import { Text, View } from 'react-native';

import { makeStyles } from '@/ui/kit/styles';
import { space, type, useTheme } from '@/ui/kit/theme';
import { LINK_WORDS } from '@/ui/words';

/** How the app is connected to a machine: a dot and a word. */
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
