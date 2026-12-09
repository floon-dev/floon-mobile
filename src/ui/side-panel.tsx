// The side panel: starting an agent, every agent to switch to, and
// settings, as chat apps keep their conversations one swipe away.

import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAgents, useFloonList } from '@/floon/hooks';
import type { AgentAddress } from '@/floon/last-agent';

import { AgentList } from './agent-list';
import { SettingsIcon } from './icons';
import { NewAgentButton } from './new-agent-button';
import { makeStyles } from './styles';
import { FONTS, radius, space, type, useTheme } from './theme';

interface Props {
  /** The agent open, marked in the list; where a new one starts. */
  open?: AgentAddress;
  close(): void;
}

export function SidePanel({ open, close }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const floons = useFloonList();
  const agents = useAgents();
  const go = (to: () => void) => {
    close();
    to();
  };
  return (
    <View style={[styles.panel, { paddingTop: top + space.s, paddingBottom: bottom + space.s }]}>
      <Text style={styles.title}>floon</Text>
      <View style={styles.newRow}>
        <NewAgentButton near={open?.floon} onPress={close} />
      </View>
      <View style={styles.list}>
        <AgentList floons={floons} agents={agents} panel open={open} onOpen={close} />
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
  title: {
    fontFamily: FONTS.roundBold,
    fontSize: 24,
    color: theme.text,
    paddingHorizontal: space.l + space.xs,
    paddingBottom: space.m,
  },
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
