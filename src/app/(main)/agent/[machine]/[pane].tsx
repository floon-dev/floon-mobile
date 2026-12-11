// An agent: its conversation, what it asks, and the prompt to write.

import { useLocalSearchParams } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { answer, interrupt, prompt } from '@/floon/actions';
import { useAgent, useAttachmentLimits, useConversation } from '@/floon/hooks';
import { rememberAgent } from '@/phone/last-agent';
import { agentName } from '@/protocol';
import { StatusDot } from '@/ui/agents/status-dot';
import { Composer } from '@/ui/conversation/composer';
import { ConversationList } from '@/ui/conversation/list/conversation-list';
import { QuestionCard } from '@/ui/conversation/question-card';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { space, type } from '@/ui/kit/theme';
import { STATUS_WORDS, statusSentence } from '@/ui/words';

/** A conversation that fails to draw takes only this screen down: the side panel stays. */
export { CrashView as ErrorBoundary } from '@/ui/kit/crash-view';

export default function AgentScreen() {
  const { machine, pane, starting } = useLocalSearchParams<{ machine: string; pane: string; starting?: string }>();
  useEffect(() => rememberAgent({ machine, pane }), [machine, pane]);
  // Another agent from the side panel shows in this same screen: it starts afresh.
  return <AgentView key={`${machine}/${pane}`} machine={machine} pane={pane} starting={!!starting} />;
}

function AgentView({ machine, pane, starting }: { machine: string; pane: string; starting: boolean }) {
  const agent = useAgent(machine, pane);
  // Just started from the app: the agent shows once it runs.
  const [seen, setSeen] = useState(false);
  if (agent && !seen) setSeen(true);
  const waiting = starting && !seen;
  const conversation = useConversation(machine, pane);
  const styles = useStyles();
  const limits = useAttachmentLimits(machine);
  const question = agent?.activity.question;
  const working = agent?.status === 'working';
  const busy = working || agent?.status === 'needs_input';
  // The screen starts below the header, and the composer keeps clear of
  // the bottom inset, which the keyboard covers: it rises that much less.
  const header = useHeaderHeight();
  // How many prompts were sent from here: the conversation shows the latest at its top.
  const [sent, setSent] = useState(0);
  const { bottom } = useSafeAreaInsets();
  // The question and the composer: under the conversation, they float over
  // its end and rise with the keyboard; on their own, the screen makes room.
  const below = (
    <>
      {question ? (
        <View style={styles.question}>
          <QuestionCard
            question={question}
            onAnswer={(option) => attempt('The answer was not sent', () => answer(machine, pane, question.id, option))}
          />
        </View>
      ) : null}
      <Composer
        working={working}
        noAgent={!agent}
        limits={limits}
        onSend={(text, attachments) => {
          setSent((count) => count + 1);
          return prompt(machine, pane, text, attachments);
        }}
        onStop={() => attempt('The agent was not stopped', () => interrupt(machine, pane))}
      />
    </>
  );
  return (
    <View style={styles.screen}>
      <Drawer.Screen
        options={{
          headerTransparent: false,
          headerTitle: () => (
            <View style={styles.title}>
              <Text style={styles.titleText} numberOfLines={1}>
                {agent?.label ?? 'Agent'}
              </Text>
              {agent ? (
                <View style={styles.subtitle}>
                  {/* Its status only when it is not just ready, as the lists say it. */}
                  {busy ? <StatusDot status={agent.status} size={6} /> : null}
                  <Text style={styles.subtitleText} numberOfLines={1}>
                    {[busy ? STATUS_WORDS[agent.status] : '', agent.project.name, agentName(agent.activity.kind)]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              ) : null}
            </View>
          ),
        }}
      />
      {conversation && !waiting ? (
        <ConversationList
          machine={machine}
          pane={pane}
          conversation={conversation}
          working={working}
          sent={sent}
          below={below}
        />
      ) : (
        <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={header - bottom} style={styles.screen}>
          {waiting ? (
            <View style={styles.center}>
              <ActivityIndicator />
              <Text style={styles.empty}>Starting…</Text>
            </View>
          ) : conversation === undefined ? (
            <View style={styles.center}>
              <ActivityIndicator />
            </View>
          ) : conversation === null ? (
            <View style={styles.center}>
              {agent && !agent.activity.session ? (
                // A new agent: its session starts with the first prompt.
                <>
                  <Text style={styles.emptyTitle}>{statusSentence(agentName(agent.activity.kind), agent.status)}</Text>
                  <Text style={styles.empty}>The conversation shows here from your first prompt.</Text>
                </>
              ) : (
                <Text style={styles.empty}>No conversation to show yet</Text>
              )}
            </View>
          ) : null}
          {below}
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { ...type.footnote, color: theme.secondary, textAlign: 'center', paddingBottom: space.m },
  emptyTitle: { ...type.title, color: theme.text, textAlign: 'center', paddingBottom: space.xs },
  question: { backgroundColor: theme.background, paddingHorizontal: space.m, paddingBottom: space.s },
  title: { alignItems: 'center', maxWidth: 260 },
  titleText: { ...type.title, color: theme.text },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 1 },
  subtitleText: { ...type.caption, color: theme.secondary },
}));
