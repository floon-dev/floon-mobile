// A session someone shared with the user ended: why, plainly, and the way
// back to the other agents.

import { router } from 'expo-router';
import { Text, View } from 'react-native';

import type { Unshare } from '@/protocol';
import { Button } from '@/ui/kit/button';
import { PeopleIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type, useTheme } from '@/ui/kit/theme';
import { UNSHARE_WORDS } from '@/ui/words';

export function SessionEnded({ why }: { why: Unshare }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.center}>
      <View style={styles.icon}>
        <PeopleIcon color={theme.secondary} size={28} />
      </View>
      <Text style={styles.title}>{UNSHARE_WORDS[why]}</Text>
      <Text style={styles.text}>To join again, ask for a new link.</Text>
      <View style={styles.action}>
        <Button kind="primary" title="Done" onPress={() => router.replace('/')} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.s },
  icon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.surface,
    marginBottom: space.s,
  },
  title: { ...type.heading, color: theme.text, textAlign: 'center' },
  text: { ...type.callout, color: theme.secondary, textAlign: 'center' },
  action: { alignSelf: 'stretch', paddingTop: space.l },
}));
