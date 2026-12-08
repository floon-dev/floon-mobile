// An agent in a list: its status, its name, its project and agent, and
// what it is doing now.

import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Agent } from '@/floon/agents';
import { AGENT_NAMES } from '@/protocol';

import { StatusDot } from './status-dot';
import { makeStyles } from './styles';
import { space, STATUS_WORDS, statusColor, type, useTheme } from './theme';

export const AgentRow = memo(function AgentRow({ agent }: { agent: Agent }) {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/agent/[floon]/[pane]', params: { floon: agent.floon, pane: agent.pane } })}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
    >
        <View style={[styles.project, { backgroundColor: theme.project[agent.project.color] }]} />
        <View style={styles.text}>
          <Text style={styles.label} numberOfLines={1}>
            {agent.label}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {agent.project.name} · {AGENT_NAMES[agent.activity.kind]}
          </Text>
        </View>
        <View style={styles.status}>
          <StatusDot status={agent.status} size={8} />
          <Text style={[styles.statusText, { color: statusColor(theme, agent.status) }]}>
            {STATUS_WORDS[agent.status]}
          </Text>
        </View>
    </Pressable>
  );
});

const useStyles = makeStyles((theme) => ({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.m,
      paddingVertical: space.m,
      paddingHorizontal: space.l,
      backgroundColor: theme.surface,
    },
    pressed: { backgroundColor: theme.raised },
    project: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
    text: { flex: 1, gap: 2 },
    label: { ...type.body, fontWeight: '500', color: theme.text },
    meta: { ...type.footnote, color: theme.secondary },
    status: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
    statusText: { ...type.caption },
}));
