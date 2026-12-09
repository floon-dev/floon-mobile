// An agent: its conversation, what it asks, and the prompt to write.

import { useLocalSearchParams } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import { useEffect, useState } from 'react';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { ActivityIndicator, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

import { answer, interrupt, prompt } from '@/floon/actions';
import { rememberAgent } from '@/phone/last-agent';
import { useAgent, useAttachmentLimits, useConversation } from '@/floon/hooks';
import { AGENT_NAMES } from '@/protocol';
import { Composer } from '@/ui/conversation/composer';
import { ConversationList } from '@/ui/conversation/conversation-list';
import { QuestionCard } from '@/ui/conversation/question-card';
import { StatusDot } from '@/ui/kit/status-dot';
import { attempt, tell } from '@/ui/kit/tell';
import { makeStyles } from '@/ui/kit/styles';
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
  const { bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={header - bottom} style={styles.screen}>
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
                    {[busy ? STATUS_WORDS[agent.status] : '', agent.project.name, AGENT_NAMES[agent.activity.kind]]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              ) : null}
            </View>
          ),
        }}
      />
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
              <Text style={styles.emptyTitle}>{statusSentence(AGENT_NAMES[agent.activity.kind], agent.status)}</Text>
              <Text style={styles.empty}>The conversation shows here from your first prompt.</Text>
            </>
          ) : (
            <Text style={styles.empty}>No conversation to show yet</Text>
          )}
        </View>
      ) : (
        <ConversationList machine={machine} conversation={conversation} working={working} />
      )}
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
        onSend={(text, attachments) =>
          prompt(machine, pane, text, attachments).catch((error) => tell('The prompt was not sent', error))
        }
        onStop={() => attempt('The agent was not stopped', () => interrupt(machine, pane))}
      />
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { ...type.footnote, color: theme.secondary, textAlign: 'center', paddingBottom: space.m },
  emptyTitle: { ...type.title, color: theme.text, textAlign: 'center', paddingBottom: space.xs },
  question: { paddingHorizontal: space.m, paddingBottom: space.s },
  title: { alignItems: 'center', maxWidth: 260 },
  titleText: { ...type.title, color: theme.text },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 1 },
  subtitleText: { ...type.caption, color: theme.secondary },
}));
