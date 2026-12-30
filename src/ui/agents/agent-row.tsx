// An agent in a list. Opens it in place of the one shown; held, what can
// be done with it.

import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Agent } from '@/floon/hooks';
import { agentName } from '@/protocol';
import { hold } from '@/ui/kit/haptics';
import { PeopleIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type, useTheme } from '@/ui/kit/theme';
import { statusWords } from '@/ui/words';

import { RowStatus } from './status-dot';

interface Props {
  agent: Agent;
  /** Whether to say its project: when its floon's agents are in several. */
  project: boolean;
  /** Whether to say its agent: when its floon's agents are of several kinds. */
  kind: boolean;
  /** The agent open: marked. */
  selected?: boolean;
  onOpen?(): void;
  /** Held down: where something can be done with it. */
  onHold?(agent: Agent): void;
}

/**
 * An agent in a list, as chat apps list conversations: its name,
 * and under it only what tells it from the others. Quiet while it is
 * ready; a breathing dot while it works; marked when it needs you.
 */
export const AgentRow = memo(function AgentRow({ agent, project, kind, selected, onOpen, onHold }: Props) {
  const theme = useTheme();
  const styles = useStyles();
  const { status } = agent;
  const needs = status === 'needs_input' && agent.answers;
  const detail = [project ? agent.project.name : '', kind ? agentName(agent.activity.kind) : '']
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={[agent.label, statusWords(status, agent.answers), peopleWords(agent.people)]
        .filter(Boolean)
        .join(', ')}
      onPress={() => {
        router.navigate({ pathname: '/agent/[machine]/[pane]', params: { machine: agent.machine, pane: agent.pane } });
        onOpen?.();
      }}
      onLongPress={
        onHold
          ? () => {
              hold();
              onHold(agent);
            }
          : undefined
      }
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
      {agent.people !== undefined ? (
        <View style={styles.people}>
          <PeopleIcon color={theme.secondary} size={14} />
          {agent.people > 0 ? <Text style={styles.meta}>{agent.people}</Text> : null}
        </View>
      ) : null}
      <RowStatus status={status} answers={agent.answers} />
    </Pressable>
  );
});

/** Who a shared agent is shared with, for screen readers. */
function peopleWords(people: number | undefined): string {
  if (people === undefined) return '';
  return people === 0 ? 'shared' : `shared with ${people}`;
}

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
  people: { flexDirection: 'row', alignItems: 'center', gap: 3 },
}));
