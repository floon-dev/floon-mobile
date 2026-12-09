// What the app opens on: the agent open when it last ran, once its floon
// shows it; until then, and when it is gone, every agent at a glance.
// Before the first pairing: what the app is for, and how to start.

import { router, useIsFocused } from 'expo-router';
import { Freeze } from 'react-freeze';
import { Text, View } from 'react-native';

import { useAgents, useMachines, useLoaded } from '@/floon/hooks';
import { AgentList } from '@/ui/agents/agent-list';
import { useRestore } from '@/ui/agents/use-restore';
import { Balloon } from '@/ui/kit/balloon';
import { Button } from '@/ui/kit/button';
import { makeStyles } from '@/ui/kit/styles';
import { space, type } from '@/ui/kit/theme';

export default function Overview() {
  // Out of view, behind an agent, it draws nothing until it shows again.
  const focused = useIsFocused();
  return (
    <Freeze freeze={!focused}>
      <Agents />
    </Freeze>
  );
}

function Agents() {
  const machines = useMachines();
  const agents = useAgents();
  const loaded = useLoaded();
  useRestore();
  if (loaded && machines.length === 0) return <Welcome />;
  return <AgentList machines={machines} agents={agents} />;
}

function Welcome() {
  const styles = useStyles();
  return (
    <View style={styles.welcome}>
      <Balloon size={104} />
      <Text style={styles.welcomeTitle}>Your agents, wherever you are</Text>
      <Text style={styles.welcomeText}>
        Pair with floon in a terminal on your computer or server to see what its agents do, answer what they ask and
        write them prompts.
      </Text>
      <View style={styles.welcomeActions}>
        <Button kind="primary" title="Add machine" onPress={() => router.push('/pair')} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.l },
  welcomeTitle: { ...type.largeTitle, color: theme.text, textAlign: 'center' },
  welcomeText: { ...type.body, color: theme.secondary, textAlign: 'center', maxWidth: 340 },
  welcomeActions: {
    alignSelf: 'stretch',
    maxWidth: 340,
    width: '100%',
    marginHorizontal: 'auto',
    gap: space.s,
    paddingTop: space.m,
  },
}));
