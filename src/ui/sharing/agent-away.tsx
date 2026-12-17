// A session shared with the user whose agent does not run now, as while
// the owner's floon starts again: floon sends nothing of it and takes
// nothing for it until the agent runs again, and the session carries on.

import { ActivityIndicator, Text, View } from 'react-native';

import { makeStyles } from '@/ui/kit/styles';
import { space, type } from '@/ui/kit/theme';
import { WAITING_FOR_AGENT } from '@/ui/words';

export function AgentAway({ owner }: { owner: string }) {
  const styles = useStyles();
  return (
    <View style={styles.center}>
      <ActivityIndicator />
      <Text style={styles.title}>{WAITING_FOR_AGENT}</Text>
      <Text style={styles.text}>No agent runs on {owner} right now. The conversation comes back once it does.</Text>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.s },
  title: { ...type.heading, color: theme.text, textAlign: 'center', paddingTop: space.s },
  text: { ...type.callout, color: theme.secondary, textAlign: 'center' },
}));
