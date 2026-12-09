// What the app opens on: the agent open when it last ran, once its floon
// shows it; until then, and when it is gone, every agent at a glance.
// Before the first pairing: what the app is for, and how to start.

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { useAgents, useMachines, useLoaded } from '@/floon/hooks';
import { type AgentAddress, recallAgent } from '@/phone/last-agent';
import { AgentList } from '@/ui/agents/agent-list';
import { Balloon } from '@/ui/kit/balloon';
import { Button } from '@/ui/kit/button';
import { makeStyles } from '@/ui/kit/styles';
import { space, type } from '@/ui/kit/theme';

/** How long the app waits for the last agent once its floon is connected. */
const SHOWS_WITHIN = 3000;

export default function Overview() {
  const floons = useMachines();
  const agents = useAgents();
  const loaded = useLoaded();
  useRestore();
  if (loaded && floons.length === 0) return <Welcome />;
  return <AgentList floons={floons} agents={agents} />;
}

/**
 * Opens the agent open when the app last ran, if its floon still runs it.
 * The overview shows when the app opens, and only then: it looks once.
 */
function useRestore() {
  const [last, setLast] = useState<AgentAddress | null | undefined>(undefined);
  const restored = useRef(false);
  const agents = useAgents();
  const floons = useMachines();
  useEffect(() => {
    void recallAgent().then((agent) => setLast(agent ?? null));
  }, []);
  const machine = last ? floons.find((each) => each.id === last.machine) : undefined;
  const connected = machine?.link === 'open';
  const shown = !!last && agents.some((agent) => agent.machine === last.machine && agent.pane === last.pane);
  useEffect(() => {
    if (restored.current || last === undefined) return;
    if (last && shown) {
      restored.current = true;
      router.navigate({ pathname: '/agent/[machine]/[pane]', params: { machine: last.machine, pane: last.pane } });
    } else if (!last || !machine) {
      restored.current = true;
    } else if (connected) {
      // Connected, and not shown yet: it may still come, a moment later.
      const timer = setTimeout(() => (restored.current = true), SHOWS_WITHIN);
      return () => clearTimeout(timer);
    }
  }, [last, shown, machine, connected]);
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
