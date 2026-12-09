// An agent in a list. Opens it in place of the one shown.

import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Agent } from '@/floon/hooks';
import { AGENT_NAMES } from '@/protocol';

import { RowStatus } from '@/ui/kit/status-dot';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type, useTheme } from '@/ui/kit/theme';
import { STATUS_WORDS } from '@/ui/words';

interface Props {
  agent: Agent;
  /** Whether to say its project: when its floon's agents are in several. */
  project: boolean;
  /** Whether to say its agent: when its floon's agents are of several kinds. */
  kind: boolean;
  /** The agent open: marked. */
  selected?: boolean;
  onOpen?(): void;
}

/**
 * An agent in a list, as chat apps list conversations: its name,
 * and under it only what tells it from the others. Quiet while it is
 * ready; a breathing dot while it works; marked when it needs you.
 */
export const AgentRow = memo(function AgentRow({ agent, project, kind, selected, onOpen }: Props) {
  const theme = useTheme();
  const styles = useStyles();
  const { status } = agent;
  const needs = status === 'needs_input';
  const detail = [project ? agent.project.name : '', kind ? AGENT_NAMES[agent.activity.kind] : '']
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${agent.label}, ${STATUS_WORDS[status]}`}
      onPress={() => {
        router.navigate({ pathname: '/agent/[machine]/[pane]', params: { machine: agent.machine, pane: agent.pane } });
        onOpen?.();
      }}
      style={({ pressed }) => [styles.row, selected || pressed ? styles.selected : null]}
    >
      <View style={styles.text}>
        <Text style={[styles.label, needs ? styles.needsLabel : null]} numberOfLines={1}>
          {agent.label}
        </Text>
        {detail ? (
          <View style={styles.detail}>
            {project ? (
              <View style={[styles.projectDot, { backgroundColor: theme.project[agent.project.color] }]} />
            ) : null}
            <Text style={styles.meta} numberOfLines={1}>
              {detail}
            </Text>
          </View>
        ) : null}
      </View>
      <RowStatus status={status} />
    </Pressable>
  );
});

const useStyles = makeStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    minHeight: 48,
    paddingVertical: space.s + 2,
    paddingHorizontal: space.m,
    borderRadius: radius.m,
  },
  selected: { backgroundColor: theme.selected },
  text: { flex: 1, gap: 2 },
  label: { ...type.body, fontWeight: '500', color: theme.text },
  needsLabel: { fontWeight: '600' },
  detail: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  projectDot: { width: 7, height: 7, borderRadius: 4 },
  meta: { ...type.footnote, color: theme.secondary },
}));
