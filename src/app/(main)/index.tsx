// What the app opens on: the agent open when it last ran, once its floon
// shows it; until then, and when it is gone, every agent at a glance.
// Before the first pairing: what the app is for, and how to start.

import { router, useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { Freeze } from 'react-freeze';
import { Linking, Text, View } from 'react-native';

import { useAgents, useMachines, useLoaded } from '@/floon/hooks';
import { COUNTING_NOTICE, PRIVACY, toldOfCounting, useCounting } from '@/phone/stats';
import { AgentList } from '@/ui/agents/agent-list';
import { useRestore } from '@/ui/agents/use-restore';
import { Balloon } from '@/ui/kit/balloon';
import { Button } from '@/ui/kit/button';
import { makeStyles } from '@/ui/kit/styles';
import { space, type } from '@/ui/kit/theme';

export default function Overview() {
  // Out of view, behind an agent, it draws nothing until it shows again.
  const focused = useIsFocused();
  // Also behind an agent: a notification tapped opens its agent.
  useRestore();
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
  if (loaded && machines.length === 0) return <Welcome />;
  return <AgentList machines={machines} agents={agents} />;
}

function Welcome() {
  const styles = useStyles();
  const counting = useCounting();
  useEffect(() => {
    if (counting) toldOfCounting();
  }, [counting]);
  return (
    <View style={styles.welcome}>
      <Balloon size={88} />
      <Text style={styles.welcomeTitle} numberOfLines={1} adjustsFontSizeToFit>
        Your agents, anywhere
      </Text>
      <Text style={styles.welcomeText}>floon is a terminal for coding agents. Work with yours from this phone.</Text>
      <View style={styles.welcomeActions}>
        <Button kind="primary" title="Pair with your computer" onPress={() => router.push('/pair')} />
        <Button
          title="Join a shared session"
          onPress={() => router.push({ pathname: '/pair', params: { join: '1' } })}
        />
        <Button kind="plain" title="New to floon? Get it at floon.dev" onPress={() => void Linking.openURL(SITE)} />
      </View>
      {counting ? (
        <Text style={styles.counting}>
          {COUNTING_NOTICE}{' '}
          <Text style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY)}>
            More
          </Text>
        </Text>
      ) : null}
    </View>
  );
}

/** Where someone without floon gets it. */
const SITE = 'https://floon.dev';

const useStyles = makeStyles((theme) => ({
  welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.l },
  welcomeTitle: { ...type.largeTitle, color: theme.text, textAlign: 'center' },
  welcomeText: { ...type.body, color: theme.secondary, textAlign: 'center', maxWidth: 320 },
  counting: { ...type.footnote, color: theme.secondary, textAlign: 'center' },
  link: { color: theme.primaryInk },
  welcomeActions: { alignSelf: 'stretch', gap: space.xs, paddingTop: space.m },
}));
