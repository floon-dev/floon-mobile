// Every agent, floon by floon. In the overview, what needs you comes first,
// answerable right there; in the side panel, the open agent is marked.

import { FlashList } from '@shopify/flash-list';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { answer } from '@/floon/actions';
import type { Agent, AgentAddress, Machine } from '@/floon/hooks';
import { AGENT_NAMES } from '@/protocol';

import { AgentRow } from './agent-row';
import { MachineIcon } from '@/ui/kit/icons';
import { NewAgentButton } from './new-agent-button';
import { QuestionCard } from '@/ui/conversation/question-card';
import { attempt } from '@/ui/kit/tell';
import { SectionHeading } from '@/ui/kit/section-heading';
import { useGroupStyles } from '@/ui/kit/list';
import { makeStyles } from '@/ui/kit/styles';
import { space, type, useTheme } from '@/ui/kit/theme';
import { LINK_WORDS, STATUS_WORDS } from '@/ui/words';

type Item =
  | { kind: 'heading'; key: string; title: string; note?: string; machine: boolean; first: boolean }
  | { kind: 'question'; key: string; agent: Agent }
  | { kind: 'agent'; key: string; agent: Agent; first: boolean; last: boolean; project: boolean; agentKind: boolean }
  | { kind: 'empty'; key: string; text: string };

interface Props {
  floons: Machine[];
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
          selected={item.kind === 'agent' && item.agent.machine === open?.machine && item.agent.pane === open?.pane}
          onOpen={onOpen}
        />
      )}
    />
  );
}

/** The rows of the list. */
function items(floons: Machine[], agents: Agent[], panel: boolean): Item[] {
  const list: Item[] = [];
  const asking = panel ? [] : agents.filter((agent) => agent.activity.question);
  if (asking.length > 0) {
    list.push({ kind: 'heading', key: 'needs-you', title: STATUS_WORDS.needs_input, machine: false, first: true });
    for (const agent of asking) list.push({ kind: 'question', key: `q-${agent.machine}-${agent.pane}`, agent });
  }
  for (const machine of floons) {
    const own = agents.filter((agent) => agent.machine === machine.id);
    const note = machine.link === 'open' ? undefined : LINK_WORDS[machine.link];
    list.push({
      kind: 'heading',
      key: `f-${machine.id}`,
      title: machine.name,
      note,
      machine: true,
      first: list.length === 0,
    });
    // In the panel, a row says its project and agent only where they differ.
    const project = new Set(own.map((agent) => agent.project.id)).size > 1;
    const agentKind = new Set(own.map((agent) => agent.activity.kind)).size > 1;
    if (own.length === 0 && machine.link === 'open') {
      list.push({ kind: 'empty', key: `e-${machine.id}`, text: 'No agents running' });
    }
    own.forEach((agent, index) =>
      list.push({
        kind: 'agent',
        key: `a-${agent.machine}-${agent.pane}`,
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
  const group = useGroupStyles();
  const theme = useTheme();
  switch (item.kind) {
    case 'heading':
      return (
        <SectionHeading
          icon={item.machine ? <MachineIcon color={theme.secondary} size={14} /> : undefined}
          note={item.note}
          needs={!item.machine}
          style={[styles.heading, panel ? null : styles.overviewHeading, item.first ? styles.headingFirst : null]}
        >
          {item.title}
        </SectionHeading>
      );
    case 'question': {
      const { agent } = item;
      const question = agent.activity.question;
      if (!question) return null;
      return (
        <View style={styles.questionItem}>
          <QuestionCard
            question={question}
            onAnswer={(option) =>
              attempt('The answer was not sent', () => answer(agent.machine, agent.pane, question.id, option))
            }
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
        <View
          style={[
            group.surface,
            styles.group,
            item.first ? [group.first, styles.groupFirst] : null,
            item.last ? [group.last, styles.groupLast] : null,
          ]}
        >
          {row}
          {item.last ? null : <View style={[group.separator, styles.separator]} />}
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
    paddingHorizontal: space.l + space.xs,
    paddingTop: space.xl,
    paddingBottom: space.xs,
  },
  // Over the rows' text, as settings' headings are.
  overviewHeading: { paddingHorizontal: space.l + space.l },
  headingFirst: { paddingTop: space.m },
  questionItem: { paddingHorizontal: space.l, paddingBottom: space.m },
  asker: { ...type.caption, color: theme.needs },
  group: { marginHorizontal: space.l, paddingHorizontal: space.xs },
  groupFirst: { paddingTop: space.xs },
  groupLast: { paddingBottom: space.xs },
  // From where the rows' text starts, as in settings.
  separator: { marginLeft: space.m },
  panelRow: { paddingHorizontal: space.s },
  empty: { ...type.callout, color: theme.secondary, paddingHorizontal: space.l + space.l, paddingVertical: space.s },
  panelEmpty: { paddingHorizontal: space.l + space.xs, paddingVertical: space.s },
}));
