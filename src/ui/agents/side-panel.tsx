// The side panel: starting an agent, every agent to switch to, and
// settings, as chat apps keep their conversations one swipe away.

import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAgents, useMachines } from '@/floon/hooks';
import type { AgentAddress } from '@/phone/last-agent';
import { SettingsIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type, useTheme } from '@/ui/kit/theme';

import { AgentList } from './agent-list';
import { NewAgentButton } from './new-agent-button';

interface Props {
  /** The agent open, marked in the list; where a new one starts. */
  open?: AgentAddress;
  close(): void;
}

export function SidePanel({ open, close }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  // Clear of the system bars, and in landscape of the camera at the side.
  const { top, bottom, left } = useSafeAreaInsets();
  const machines = useMachines();
  const agents = useAgents();
  const go = (to: () => void) => {
    close();
    to();
  };
  return (
    <View style={[styles.panel, { paddingTop: top + space.s, paddingBottom: bottom + space.s, paddingLeft: left }]}>
      <Text style={styles.title}>floon</Text>
      <View style={styles.newRow}>
        <NewAgentButton near={open?.machine} onPress={close} />
      </View>
      <View style={styles.list}>
        <AgentList machines={machines} agents={agents} panel open={open} onOpen={close} />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => go(() => router.push('/settings'))}
        style={({ pressed }) => [styles.action, pressed ? styles.pressed : null]}
      >
        <SettingsIcon color={theme.secondary} size={20} />
        <Text style={styles.actionText}>Settings</Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  panel: { flex: 1, backgroundColor: theme.background, gap: space.xs },
  title: { ...type.largeTitle, color: theme.text, paddingHorizontal: space.l + space.xs, paddingBottom: space.m },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    marginHorizontal: space.s,
    paddingHorizontal: space.m,
    paddingVertical: space.m,
    borderRadius: radius.m,
  },
  pressed: { backgroundColor: theme.selected },
  actionText: { ...type.body, fontWeight: '500', color: theme.text },
  newRow: { paddingHorizontal: space.m },
  list: { flex: 1 },
}));
