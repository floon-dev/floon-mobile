// Every agent, floon by floon. In the overview, what needs you comes first,
// answerable right there; in the side panel, the open agent is marked.

import { FlashList } from '@shopify/flash-list';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Agent } from '@/floon/agents';
import { connection } from '@/floon/connections';
import type { AgentAddress } from '@/floon/last-agent';
import type { Floon } from '@/floon/store';
import { AGENT_NAMES } from '@/protocol';

import { AgentRow } from './agent-row';
import { MachineIcon } from './icons';
import { NewAgentButton } from './new-agent-button';
import { QuestionCard } from './question-card';
import { makeStyles } from './styles';
import { radius, space, type, useTheme } from './theme';

type Item =
  | { kind: 'heading'; key: string; title: string; note?: string; machine: boolean; first: boolean }
  | { kind: 'question'; key: string; agent: Agent }
  | { kind: 'agent'; key: string; agent: Agent; first: boolean; last: boolean; project: boolean; agentKind: boolean }
  | { kind: 'empty'; key: string; text: string };

interface Props {
  floons: Floon[];
  agents: Agent[];
  /** The side panel's list, else the overview's. */
  panel?: boolean;
  /** The agent open, marked in the panel. */
  open?: AgentAddress;
  /** After an agent was opened from the list. */
  onOpen?(): void;
}

export function AgentList({ floons, agents, panel = false, open, onOpen }: Props) {
  const data = useMemo(() => items(floons, agents, panel), [floons, agents, panel]);
  const styles = useStyles();
  return (
    <FlashList
      data={data}
      keyExtractor={(item) => item.key}
      getItemType={(item) => item.kind}
      extraData={open}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={panel ? styles.panelContent : styles.content}
      // The overview starts agents from its top, as the panel does.
      ListHeaderComponent={
        panel ? null : (
          <View style={styles.overviewNew}>
            <NewAgentButton />
          </View>
        )
      }
      renderItem={({ item }) => (
        <ListItem
          item={item}
          panel={panel}
          selected={item.kind === 'agent' && item.agent.floon === open?.floon && item.agent.pane === open?.pane}
          onOpen={onOpen}
        />
      )}
    />
  );
}

/** The rows of the list. */
function items(floons: Floon[], agents: Agent[], panel: boolean): Item[] {
  const list: Item[] = [];
  const asking = panel ? [] : agents.filter((agent) => agent.activity.question);
  if (asking.length > 0) {
    list.push({ kind: 'heading', key: 'needs-you', title: 'Needs you', machine: false, first: true });
    for (const agent of asking) list.push({ kind: 'question', key: `q-${agent.floon}-${agent.pane}`, agent });
  }
  for (const floon of floons) {
    const own = agents.filter((agent) => agent.floon === floon.id);
    const note =
      floon.state.link === 'open' ? undefined : floon.state.link === 'connecting' ? 'Connecting…' : 'Offline';
    list.push({
      kind: 'heading',
      key: `f-${floon.id}`,
      title: floon.name,
      note,
      machine: true,
      first: list.length === 0,
    });
    // In the panel, a row says its project and agent only where they differ.
    const project = new Set(own.map((agent) => agent.project.id)).size > 1;
    const agentKind = new Set(own.map((agent) => agent.activity.kind)).size > 1;
    if (own.length === 0 && floon.state.link === 'open') {
      list.push({ kind: 'empty', key: `e-${floon.id}`, text: 'No agents running' });
    }
    own.forEach((agent, index) =>
      list.push({
        kind: 'agent',
        key: `a-${agent.floon}-${agent.pane}`,
        agent,
        first: index === 0,
        last: index === own.length - 1,
        project,
        agentKind,
      }),
    );
  }
  return list;
}

function ListItem({
  item,
  panel,
  selected,
  onOpen,
}: {
  item: Item;
  panel: boolean;
  selected: boolean;
  onOpen?(): void;
}) {
  const styles = useStyles();
  const theme = useTheme();
  switch (item.kind) {
    case 'heading':
      return (
        <View style={[styles.heading, panel ? null : styles.overviewHeading, item.first ? styles.headingFirst : null]}>
          {item.machine ? <MachineIcon color={theme.secondary} size={14} /> : null}
          <Text style={[styles.headingText, item.machine ? null : styles.needsHeading]} numberOfLines={1}>
            {item.title}
          </Text>
          {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
        </View>
      );
    case 'question': {
      const { agent } = item;
      const question = agent.activity.question;
      if (!question) return null;
      return (
        <View style={styles.questionItem}>
          <QuestionCard
            question={question}
            onAnswer={(option) => connection(agent.floon)?.answer(agent.pane, question.id, option)}
            heading={
              <Text style={styles.asker} numberOfLines={1}>
                {[agent.label, agent.project.name, AGENT_NAMES[agent.activity.kind]]
                  .filter((part, index, parts) => parts.indexOf(part) === index)
                  .join(' · ')}
              </Text>
            }
          />
        </View>
      );
    }
    case 'agent': {
      const row = (
        <AgentRow
          agent={item.agent}
          project={item.project}
          kind={item.agentKind}
          selected={selected}
          onOpen={onOpen}
        />
      );
      // In the panel, on its own ground; in the overview, grouped on a surface, as settings are.
      if (panel) return <View style={styles.panelRow}>{row}</View>;
      return (
        <View style={[styles.group, item.first ? styles.groupFirst : null, item.last ? styles.groupLast : null]}>
          {row}
          {item.last ? null : <View style={styles.separator} />}
        </View>
      );
    }
    case 'empty':
      return <Text style={[styles.empty, panel ? styles.panelEmpty : null]}>{item.text}</Text>;
  }
}

const useStyles = makeStyles((theme) => ({
  content: { paddingTop: space.s, paddingBottom: space.xxl },
  overviewNew: { paddingHorizontal: space.l, paddingBottom: space.s },
  panelContent: { paddingBottom: space.l },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingHorizontal: space.l + space.xs,
    paddingTop: space.xl,
    paddingBottom: space.xs,
  },
  // Over the rows' text, as settings' headings are.
  overviewHeading: { paddingHorizontal: space.l + space.l },
  headingFirst: { paddingTop: space.m },
  headingText: { ...type.footnote, fontWeight: '600', color: theme.secondary, flex: 1 },
  needsHeading: { color: theme.needs },
  note: { ...type.footnote, color: theme.secondary },
  questionItem: { paddingHorizontal: space.l, paddingBottom: space.m },
  asker: { ...type.caption, color: theme.needs },
  group: { marginHorizontal: space.l, paddingHorizontal: space.xs, backgroundColor: theme.surface },
  groupFirst: { borderTopLeftRadius: radius.m, borderTopRightRadius: radius.m, paddingTop: space.xs },
  groupLast: { borderBottomLeftRadius: radius.m, borderBottomRightRadius: radius.m, paddingBottom: space.xs },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: theme.separator, marginLeft: space.m },
  panelRow: { paddingHorizontal: space.s },
  empty: { ...type.callout, color: theme.secondary, paddingHorizontal: space.l + space.l, paddingVertical: space.s },
  panelEmpty: { paddingHorizontal: space.l + space.xs, paddingVertical: space.s },
}));
