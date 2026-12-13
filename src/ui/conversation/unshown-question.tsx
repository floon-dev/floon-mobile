// Where an agent needs the user but floon could not read what it asks: says
// so, and where to answer, rather than leaving the user to wait for a card.

import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type } from '@/ui/kit/theme';

/** How long the question may take to come after the agent asks: floon reads it from the agent's records. */
const QUESTION_COMES_WITHIN = 2500;

export function UnshownQuestion({ agent, machine }: { agent: string; machine: string }) {
  const styles = useStyles();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), QUESTION_COMES_WITHIN);
    return () => clearTimeout(timer);
  }, []);
  if (!late) return null;
  return (
    <Animated.View entering={FadeIn} style={styles.card}>
      <Text style={styles.text}>
        {agent} asks something the app cannot show. Answer it on {machine}.
      </Text>
    </Animated.View>
  );
}

const useStyles = makeStyles((theme) => ({
  card: {
    backgroundColor: theme.surface,
    borderRadius: radius.l,
    padding: space.l,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.needs,
  },
  text: { ...type.callout, color: theme.text },
}));
