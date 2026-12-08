// Home: what needs you, across every floon and project, answerable right
// here; then every agent, floon by floon.

import { FlashList } from '@shopify/flash-list';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Agent } from '@/floon/agents';
import { connection } from '@/floon/connections';
import { useAgents, useFloonList } from '@/floon/hooks';
import type { Floon } from '@/floon/store';
import { AGENT_NAMES } from '@/protocol';
import { AgentRow } from '@/ui/agent-row';
import { QuestionCard } from '@/ui/question-card';
import { makeStyles } from '@/ui/styles';
import { radius, space, type } from '@/ui/theme';

type Item =
  | { kind: 'heading'; key: string; title: string; note?: string }
  | { kind: 'question'; key: string; agent: Agent }
  | { kind: 'agent'; key: string; agent: Agent; first: boolean; last: boolean }
  | { kind: 'empty'; key: string; text: string };

/** The rows of the home screen. */
function items(floons: Floon[], agents: Agent[]): Item[] {
  const list: Item[] = [];
  const asking = agents.filter((agent) => agent.activity.question);
  if (asking.length > 0) {
    list.push({ kind: 'heading', key: 'needs-you', title: 'Needs you' });
    for (const agent of asking) list.push({ kind: 'question', key: `q-${agent.floon}-${agent.pane}`, agent });
  }
  for (const floon of floons) {
    const own = agents.filter((agent) => agent.floon === floon.id);
    const note = floon.state.link === 'open' ? undefined : floon.state.link === 'connecting' ? 'Connecting…' : 'Offline';
    list.push({ kind: 'heading', key: `f-${floon.id}`, title: floon.name, note });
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
      }),
    );
  }
  return list;
}

export default function Home() {
  const floons = useFloonList();
  const agents = useAgents();
  const data = useMemo(() => items(floons, agents), [floons, agents]);
  const styles = useStyles();
  return (
    <FlashList
      data={data}
      keyExtractor={(item) => item.key}
      getItemType={(item) => item.kind}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      renderItem={({ item }) => <HomeItem item={item} />}
    />
  );
}

function HomeItem({ item }: { item: Item }) {
  const styles = useStyles();
  switch (item.kind) {
    case 'heading':
      return (
        <View style={styles.heading}>
          <Text style={styles.headingText}>{item.title}</Text>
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
                {agent.label} · {agent.project.name} · {AGENT_NAMES[agent.activity.kind]}
              </Text>
            }
          />
        </View>
      );
    }
    case 'agent':
      return (
        <View style={[styles.group, item.first ? styles.groupFirst : null, item.last ? styles.groupLast : null]}>
          <AgentRow agent={item.agent} />
          {item.last ? null : <View style={styles.separator} />}
        </View>
      );
    case 'empty':
      return <Text style={styles.empty}>{item.text}</Text>;
  }
}

const useStyles = makeStyles((theme) => ({
  content: { paddingBottom: space.xxl },
  heading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: space.l + space.xs,
    paddingTop: space.xl,
    paddingBottom: space.s,
  },
  headingText: { ...type.heading, color: theme.text },
  note: { ...type.footnote, color: theme.secondary },
  questionItem: { paddingHorizontal: space.l, paddingBottom: space.m },
  asker: { ...type.caption, color: theme.needs },
  group: { marginHorizontal: space.l, overflow: 'hidden', backgroundColor: theme.surface },
  groupFirst: { borderTopLeftRadius: radius.m, borderTopRightRadius: radius.m },
  groupLast: { borderBottomLeftRadius: radius.m, borderBottomRightRadius: radius.m },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: theme.separator, marginLeft: space.l + 4 + space.m },
  empty: { ...type.callout, color: theme.secondary, paddingHorizontal: space.l + space.l },
}));
