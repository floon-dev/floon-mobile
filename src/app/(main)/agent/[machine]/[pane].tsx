// An agent: its conversation, what it asks, and the prompt to write. On
// the user's own floon, the people they share it with; on someone else's,
// the session they share, written in only once the owner lets them.

import { useLocalSearchParams } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, useWindowDimensions, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { answer, interrupt, prompt } from '@/floon/actions';
import {
  useAgent,
  useAsking,
  useAttachmentLimits,
  useConversation,
  useEnded,
  useGuestMachine,
  useMachineLink,
  useMachineName,
  useSharedPane,
  useSharedSession,
  useShares,
  useWebApp,
} from '@/floon/hooks';
import { rememberAgent } from '@/phone/last-agent';
import { agentName } from '@/protocol';
import { StatusDot } from '@/ui/agents/status-dot';
import { Composer } from '@/ui/conversation/composer';
import { ConversationList } from '@/ui/conversation/list/conversation-list';
import { QuestionCard } from '@/ui/conversation/question-card';
import { UnshownQuestion } from '@/ui/conversation/unshown-question';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { space, type } from '@/ui/kit/theme';
import { ViewSwitch } from '@/ui/preview/view-switch';
import { WebApp } from '@/ui/preview/web-app';
import { AgentAway } from '@/ui/sharing/agent-away';
import { GuestBar } from '@/ui/sharing/guest-bar';
import { PeopleButton } from '@/ui/sharing/people-button';
import { PeopleSheet } from '@/ui/sharing/people-sheet';
import { SessionEnded } from '@/ui/sharing/session-ended';
import { SessionSheet } from '@/ui/sharing/session-sheet';
import { LINK_WORDS, statusSentence, statusWords } from '@/ui/words';

/** The widest the title of the header gets, however wide the screen. */
const TITLE_WIDTH = 260;
/** What the header keeps between its title and its sides. */
const TITLE_MARGIN = 16;
/** The share of the screen a question's answers may take; they scroll beyond, and the conversation stays in sight. */
const ANSWERS_SHARE = 0.4;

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
  // A session nothing was said in yet, e.g. as only its model was switched: shown as a new agent.
  const unsaid = conversation?.entries.length === 0 && conversation.waiting.length === 0;
  const styles = useStyles();
  const limits = useAttachmentLimits(machine);
  const question = agent?.activity.question;
  const machineName = useMachineName(machine);
  const link = useMachineLink(machine);
  const connected = link === 'open';
  const { width, height } = useWindowDimensions();
  const working = agent?.status === 'working';
  const busy = working || agent?.status === 'needs_input';
  // The screen starts below the header, and the composer keeps clear of
  // the bottom inset, which the keyboard covers: it rises that much less.
  const header = useHeaderHeight();
  // How many prompts were sent from here: the conversation shows the latest at its top.
  const [sent, setSent] = useState(0);
  // In landscape, the camera at the side: nothing under it.
  const { bottom, left, right } = useSafeAreaInsets();
  // The project's web app, where floon opens it: shown instead of the
  // conversation, and kept as it was while the conversation shows.
  const webApp = useWebApp(machine, pane, agent?.project.id);
  const [web, setWeb] = useState(false);
  const [webOpened, setWebOpened] = useState(false);
  if (web && !webOpened) setWebOpened(true);
  if (!webApp && (web || webOpened)) {
    setWeb(false);
    setWebOpened(false);
  }
  const toChat = useCallback(() => setWeb(false), []);
  // Shared: the owner's people, or the guest's session and whether they write.
  const guest = useGuestMachine(machine);
  const session = useSharedSession(machine, pane);
  const ended = useEnded(machine, pane);
  const [people, setPeople] = useState(false);
  // The header centres the title between its sides, and keeps it clear
  // only of one button on the right: a long name stops short of them all.
  const [buttonsWidth, setButtonsWidth] = useState(0);
  const titleWidth = Math.min(TITLE_WIDTH, width - 2 * (buttonsWidth + Math.max(left, right) + TITLE_MARGIN));
  const reads = guest && !session?.writes;
  // No agent runs in the session shared with the user now: floon sends
  // nothing of it and takes nothing for it, till one runs again.
  const away = guest && !!session?.waiting_for_agent;
  const writer = session?.guests.find((each) => each.writes && !each.you)?.name;
  // The question and the composer: under the conversation, they float over
  // its end and rise with the keyboard; on their own, the screen makes room.
  // A guest who reads sees what the agent asks in the conversation only.
  const below = away ? (
    // Asking to write is theirs, not the agent's: it still goes.
    reads ? (
      <GuestBar machine={machine} pane={pane} asked={session?.asked ?? false} writer={writer} />
    ) : null
  ) : (
    <>
      {question && agent?.answers ? (
        <View style={styles.question}>
          <QuestionCard
            question={question}
            maxAnswersHeight={height * ANSWERS_SHARE}
            onAnswer={(reply) => answer(machine, pane, question.id, reply)}
          />
        </View>
      ) : agent?.status === 'needs_input' && agent.answers ? (
        <View style={styles.question}>
          <UnshownQuestion agent={agentName(agent.activity.kind)} machine={machineName ?? 'the computer'} />
        </View>
      ) : null}
      {reads ? (
        <GuestBar machine={machine} pane={pane} asked={session?.asked ?? false} writer={writer} />
      ) : (
        <Composer
          // A composer of its own for each agent, holding what was written to it.
          key={`${machine}/${pane}`}
          to={{ machine, pane }}
          working={working}
          noAgent={!agent}
          limits={limits}
          onSend={(text, attachments) => {
            setSent((count) => count + 1);
            return prompt(machine, pane, text, attachments);
          }}
          onStop={() => attempt('The agent was not stopped', () => interrupt(machine, pane))}
        />
      )}
    </>
  );
  // A session shared with the user that ended: why, and nothing more.
  if (ended && !session) {
    return (
      <View style={[styles.screen, { paddingLeft: left, paddingRight: right }]}>
        <Drawer.Screen options={{ headerRight: undefined, headerTitle: agent?.label ?? 'Session' }} />
        <SessionEnded why={ended} />
      </View>
    );
  }
  const headerButtons = (
    <View style={styles.headerButtons} onLayout={(event) => setButtonsWidth(event.nativeEvent.layout.width)}>
      {guest ? (
        session ? (
          <PeopleButton people={session.guests.length} onPress={() => setPeople(true)} />
        ) : null
      ) : agent ? (
        // Only an agent's session is shared.
        <OwnerPeopleButton machine={machine} pane={pane} onPress={() => setPeople(true)} />
      ) : null}
      {webApp ? <ViewSwitch web={web} onPress={() => setWeb((shown) => !shown)} /> : null}
    </View>
  );
  return (
    <View style={[styles.screen, { paddingLeft: left, paddingRight: right }]}>
      <Drawer.Screen
        options={{
          headerTransparent: false,
          // A swipe in a web page is the page's, not the side panel's.
          swipeEnabled: !web,
          headerRight: () => headerButtons,
          headerTitle: () => (
            <View style={[styles.title, { maxWidth: titleWidth }]}>
              <Text style={styles.titleText} numberOfLines={1}>
                {/* Waiting for its agent, a session shared with the user still has its name. */}
                {agent?.label ?? session?.label ?? 'Agent'}
              </Text>
              {agent ? (
                <View style={styles.subtitle}>
                  {/* Its status only when it is not just ready, as the lists say it;
                      not connected, nobody knows it. */}
                  {connected && busy ? <StatusDot status={agent.status} size={6} /> : null}
                  <Text style={styles.subtitleText} numberOfLines={1}>
                    {[
                      connected ? (busy ? statusWords(agent.status, agent.answers) : '') : LINK_WORDS[link],
                      agent.project.name,
                      agentName(agent.activity.kind),
                    ]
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
        {away ? (
          <View style={styles.screen}>
            <AgentAway owner={machineName ?? 'their machine'} />
            {below}
          </View>
        ) : conversation && !unsaid && !waiting ? (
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
            ) : conversation === null || unsaid ? (
              <View style={styles.center}>
                {agent && (unsaid || !agent.activity.session) ? (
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
      {guest && session ? (
        <SessionSheet
          machine={machine}
          owner={machineName ?? 'their machine'}
          session={session}
          open={people}
          onClose={() => setPeople(false)}
        />
      ) : null}
      {!guest && agent ? (
        <PeopleSheet machine={machine} pane={pane} label={agent.label} open={people} onClose={() => setPeople(false)} />
      ) : null}
      {webApp && agent && webOpened ? (
        <View
          style={[styles.over, { left, right }, web ? null : styles.hidden]}
          pointerEvents={web ? 'auto' : 'none'}
          importantForAccessibility={web ? 'auto' : 'no-hide-descendants'}
          accessibilityElementsHidden={!web}
        >
          <WebApp
            machine={machine}
            project={webApp.project}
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

/** The People button of the user's own agent, where its floon shares: how many are in it, and whether someone asks. */
function OwnerPeopleButton({ machine, pane, onPress }: { machine: string; pane: string; onPress(): void }) {
  const shares = useShares(machine);
  const { guests } = useSharedPane(machine, pane);
  const asking = useAsking(machine, pane);
  if (!shares) return null;
  return <PeopleButton people={guests.length} asking={asking} onPress={onPress} />;
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: theme.background },
  hidden: { opacity: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { ...type.footnote, color: theme.secondary, textAlign: 'center', paddingBottom: space.m },
  emptyTitle: { ...type.title, color: theme.text, textAlign: 'center', paddingBottom: space.xs },
  question: { backgroundColor: theme.background, paddingHorizontal: space.m, paddingBottom: space.s },
  title: { alignItems: 'center' },
  titleText: { ...type.title, color: theme.text },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 1 },
  subtitleText: { ...type.caption, color: theme.secondary },
  headerButtons: { flexDirection: 'row', alignItems: 'center' },
}));
