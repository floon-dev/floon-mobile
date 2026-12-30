// Every agent, floon by floon. In the overview, what needs you comes first,
// answerable right there; in the side panel, the open agent is marked.

import { FlashList } from '@shopify/flash-list';
import { forwardRef, memo, useState } from 'react';
import { Text, View, type ScrollViewProps } from 'react-native';
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';

import { answer } from '@/floon/actions';
import type { Agent, Machine } from '@/floon/hooks';
import type { AgentAddress } from '@/phone/last-agent';
import { agentName } from '@/protocol';
import { QuestionCard } from '@/ui/conversation/question-card';
import { BUTTON_HEIGHT } from '@/ui/kit/button';
import { MachineIcon, PeopleIcon } from '@/ui/kit/icons';
import { useGroupStyles } from '@/ui/kit/list';
import { SectionHeading } from '@/ui/kit/section-heading';
import { makeStyles } from '@/ui/kit/styles';
import { space, type, useTheme } from '@/ui/kit/theme';

import { AgentRow } from './agent-row';
import { AgentSheet } from './agent-sheet';
import { agentListItems, type Item } from './list-items';
import { NewAgentButton } from './new-agent-button';

interface Props {
  machines: Machine[];
  agents: Agent[];
  /** The side panel's list, else the overview's. */
  panel?: boolean;
  /** The agent open, marked in the panel. */
  open?: AgentAddress;
  /** After an agent was opened from the list. */
  onOpen?(): void;
}

/** Room kept above the keyboard below a question's field: its Send button, and the card's edge. */
const BELOW_FIELD = space.m + BUTTON_HEIGHT + space.l + space.m;

/** Scrolls the field of a question being answered, and its Send button, above the keyboard. */
const KeyboardAwareList = forwardRef<KeyboardAwareScrollViewRef, ScrollViewProps>(
  function KeyboardAwareList(props, ref) {
    return <KeyboardAwareScrollView {...props} ref={ref} bottomOffset={BELOW_FIELD} />;
  },
);

export function AgentList({ machines, agents, panel = false, open, onOpen }: Props) {
  const data = useRows(machines, agents, panel);
  const styles = useStyles();
  const [held, setHeld] = useState<AgentAddress>();
  // On someone else's machine, a guest's agents are not theirs to close.
  const own = new Set(machines.filter((machine) => !machine.guest).map((machine) => machine.id));
  return (
    <>
      <FlashList
        data={data}
        keyExtractor={(item) => item.key}
        getItemType={(item) => item.kind}
        extraData={open}
        contentInsetAdjustmentBehavior="automatic"
        // Only the overview answers questions.
        renderScrollComponent={panel ? undefined : KeyboardAwareList}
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
            onHold={item.kind === 'agent' && own.has(item.agent.machine) ? setHeld : undefined}
          />
        )}
      />
      <AgentSheet held={held} onClose={() => setHeld(undefined)} />
    </>
  );
}

/** The rows of the list: those that did not change stay the same objects, so that they need not draw again. */
function useRows(machines: Machine[], agents: Agent[], panel: boolean): Item[] {
  const [last, setLast] = useState(() => ({ machines, agents, panel, items: agentListItems(machines, agents, panel) }));
  if (last.machines === machines && last.agents === agents && last.panel === panel) return last.items;
  const items = agentListItems(machines, agents, panel, last.items);
  setLast({ machines, agents, panel, items });
  return items;
}

const ListItem = memo(function ListItem({
  item,
  panel,
  selected,
  onOpen,
  onHold,
}: {
  item: Item;
  panel: boolean;
  selected: boolean;
  onOpen?(): void;
  onHold?(agent: Agent): void;
}) {
  const styles = useStyles();
  const group = useGroupStyles();
  const theme = useTheme();
  switch (item.kind) {
    case 'heading':
      return (
        <SectionHeading
          icon={
            item.role === 'machine' ? (
              <MachineIcon color={theme.secondary} size={14} />
            ) : item.role === 'owner' ? (
              <PeopleIcon color={theme.secondary} size={14} />
            ) : undefined
          }
          note={item.note}
          needs={item.role === 'needs'}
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
            onAnswer={(reply) => answer(agent.machine, agent.pane, question.id, reply)}
            heading={
              <Text style={styles.asker} numberOfLines={1}>
                {[agent.label, agent.project.name, agentName(agent.activity.kind)]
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
          onHold={onHold}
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
});

const useStyles = makeStyles((theme) => ({
  content: { paddingTop: space.s, paddingBottom: space.xxl },
  overviewNew: { paddingHorizontal: space.l, paddingBottom: space.s },
  panelContent: { paddingBottom: space.l },
  heading: { paddingHorizontal: space.l + space.xs, paddingTop: space.xl, paddingBottom: space.xs },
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
