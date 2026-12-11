// An agent: its conversation, what it asks, and the prompt to write.

import { useLocalSearchParams } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { answer, interrupt, prompt } from '@/floon/actions';
import { useAgent, useAttachmentLimits, useConversation, useWebApp } from '@/floon/hooks';
import { rememberAgent } from '@/phone/last-agent';
import { agentName } from '@/protocol';
import { StatusDot } from '@/ui/agents/status-dot';
import { Composer } from '@/ui/conversation/composer';
import { ConversationList } from '@/ui/conversation/list/conversation-list';
import { QuestionCard } from '@/ui/conversation/question-card';
import { tap } from '@/ui/kit/haptics';
import { ChatIcon, WebIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { PRESSED_OPACITY, space, type, useTheme } from '@/ui/kit/theme';
import { WebApp } from '@/ui/preview/web-app';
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
  // The project's web app, where floon opens it: shown instead of the
  // conversation, and kept as it was while the conversation shows.
  const webApp = useWebApp(machine, agent?.project.id);
  const [web, setWeb] = useState(false);
  const [webOpened, setWebOpened] = useState(false);
  if (web && !webOpened) setWebOpened(true);
  if (!webApp && (web || webOpened)) {
    setWeb(false);
    setWebOpened(false);
  }
  const toChat = useCallback(() => setWeb(false), []);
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
          // A swipe in a web page is the page's, not the side panel's.
          swipeEnabled: !web,
          headerRight: webApp ? () => <ViewSwitch web={web} onPress={() => setWeb((shown) => !shown)} /> : undefined,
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
      {/* Both stay laid out, the web app over the conversation: switching
          only shows or hides it, and measures nothing again. */}
      <View
        style={styles.screen}
        importantForAccessibility={web ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={web}
      >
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
                    <Text style={styles.emptyTitle}>
                      {statusSentence(agentName(agent.activity.kind), agent.status)}
                    </Text>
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
      {webApp && agent && webOpened ? (
        <View
          style={[styles.over, web ? null : styles.hidden]}
          pointerEvents={web ? 'auto' : 'none'}
          importantForAccessibility={web ? 'auto' : 'no-hide-descendants'}
          accessibilityElementsHidden={!web}
        >
          <WebApp
            machine={machine}
            project={agent.project.id}
            address={webApp.address}
            hosts={webApp.hosts}
            shown={web}
            onLeave={toChat}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Switches between the conversation and the project's web app. */
function ViewSwitch({ web, onPress }: { web: boolean; onPress(): void }) {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={web ? 'Conversation' : 'Web app'}
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.switch, pressed ? styles.pressed : null]}
    >
      {web ? <ChatIcon color={theme.text} /> : <WebIcon color={theme.text} />}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: theme.background },
  hidden: { opacity: 0 },
  switch: { paddingHorizontal: space.l, paddingVertical: space.s },
  pressed: { opacity: PRESSED_OPACITY },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { ...type.footnote, color: theme.secondary, textAlign: 'center', paddingBottom: space.m },
  emptyTitle: { ...type.title, color: theme.text, textAlign: 'center', paddingBottom: space.xs },
  question: { backgroundColor: theme.background, paddingHorizontal: space.m, paddingBottom: space.s },
  title: { alignItems: 'center', maxWidth: 260 },
  titleText: { ...type.title, color: theme.text },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 1 },
  subtitleText: { ...type.caption, color: theme.secondary },
}));
