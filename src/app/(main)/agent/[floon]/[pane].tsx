// An agent: its conversation, what it asks, and the prompt to write.

import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import { useEffect, useRef, useState } from 'react';
import { useHeaderHeight } from 'expo-router/react-navigation';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

import { connection } from '@/floon/connections';
import { rememberAgent } from '@/floon/last-agent';
import { useAgent, useConversation, useTakesAttachments } from '@/floon/hooks';
import { AGENT_NAMES, type Entry } from '@/protocol';
import { Composer } from '@/ui/composer';
import { conversationItems, type Item } from '@/ui/conversation';
import { ItemView } from '@/ui/entry-view';
import { ShownFloon } from '@/ui/prompt-files';
import { ArrowDownIcon } from '@/ui/icons';
import { QuestionCard } from '@/ui/question-card';
import { StatusDot } from '@/ui/status-dot';
import { makeStyles } from '@/ui/styles';
import { radius, space, STATUS_WORDS, type, useTheme } from '@/ui/theme';

export default function AgentScreen() {
  const { floon, pane, starting } = useLocalSearchParams<{ floon: string; pane: string; starting?: string }>();
  useEffect(() => rememberAgent({ floon, pane }), [floon, pane]);
  // Another agent from the side panel shows in this same screen: it starts afresh.
  return <AgentView key={`${floon}/${pane}`} floon={floon} pane={pane} starting={!!starting} />;
}

function AgentView({ floon, pane, starting }: { floon: string; pane: string; starting: boolean }) {
  const agent = useAgent(floon, pane);
  // Just started from the app: the agent shows once it runs.
  const [seen, setSeen] = useState(false);
  if (agent && !seen) setSeen(true);
  const waiting = starting && !seen;
  const conversation = useConversation(floon, pane);
  const styles = useStyles();
  const link = connection(floon);
  const attachable = useTakesAttachments(floon);
  const question = agent?.activity.question;
  const working = agent?.status === 'working';
  const busy = working || agent?.status === 'needs_input';
  const items = useItems(conversation?.entries, working);
  const list = useRef<FlashListRef<Item>>(null);
  const latest = useLatest(items.length);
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
              <Text style={styles.emptyTitle}>
                {AGENT_NAMES[agent.activity.kind]} is {agent.status === 'working' ? 'working' : 'ready'}
              </Text>
              <Text style={styles.empty}>The conversation shows here from your first prompt.</Text>
            </>
          ) : (
            <Text style={styles.empty}>No conversation to show yet</Text>
          )}
        </View>
      ) : (
        <ShownFloon value={floon}>
          <View style={styles.conversation}>
            <FlashList
              ref={list}
              data={items}
              keyExtractor={(item) => item.id}
              getItemType={(item) => item.type}
              renderItem={({ item }) => <ItemView item={item} />}
              ItemSeparatorComponent={Gap}
              contentContainerStyle={styles.entries}
              maintainVisibleContentPosition={{ startRenderingFromBottom: true, autoscrollToBottomThreshold: 0.2 }}
              keyboardDismissMode="interactive"
              keyboardShouldPersistTaps="handled"
              onScroll={latest.onScroll}
              scrollEventThrottle={100}
              ListHeaderComponent={
                conversation.earlier ? <Text style={styles.empty}>Earlier entries are only in floon</Text> : null
              }
              ListFooterComponent={working ? <Working /> : null}
            />
            <Fade edge="top" />
            <Fade edge="bottom" />
            {latest.away ? (
              <JumpToLatest fresh={latest.fresh} onPress={() => list.current?.scrollToEnd({ animated: true })} />
            ) : null}
          </View>
        </ShownFloon>
      )}
      {question ? (
        <View style={styles.question}>
          <QuestionCard question={question} onAnswer={(option) => link?.answer(pane, question.id, option)} />
        </View>
      ) : null}
      <Composer
        working={working}
        waiting={!agent}
        attachable={attachable}
        onSend={(text, attachments) => {
          const request = link?.prompt(pane, text, attachments);
          // What floon refuses of the files, it says.
          if (request !== undefined && attachments.length > 0) tellFailure(floon, request);
        }}
        onStop={() => link?.interrupt(pane)}
      />
    </KeyboardAvoidingView>
  );
}

/** Shows what floon answers to `request` if it refuses it, while it may. */
function tellFailure(floon: string, request: number) {
  const link = connection(floon);
  if (!link) return;
  const stop = link.onFailure((failure) => {
    if (failure.request !== request) return;
    stop();
    Alert.alert('floon did not take the files', failure.message);
  });
  setTimeout(stop, FAILS_WITHIN);
}

/** How long floon may take to refuse a prompt's files. */
const FAILS_WITHIN = 30_000;

/** Between rows: more before a prompt, which starts a turn; little before a turn's end. */
function Gap({ leadingItem, trailingItem }: { leadingItem?: Item; trailingItem?: Item }) {
  const height =
    trailingItem?.type === 'prompt' && leadingItem ? space.xxl : trailingItem?.type === 'turn-end' ? space.xs : space.m;
  return <View style={{ height }} />;
}

/**
 * The rows of a conversation. Those that did not change stay identical,
 * so that they do not draw again: worked out again only when it changes.
 */
function useItems(entries: Entry[] | undefined, working: boolean): Item[] {
  const [last, setLast] = useState(() => ({
    entries,
    working,
    items: entries ? conversationItems(entries, working) : [],
  }));
  if (last.entries === entries && last.working === working) return last.items;
  const items = entries ? conversationItems(entries, working, last.items) : [];
  setLast({ entries, working, items });
  return items;
}

/** How far from the end the list may be and still count as there. */
const NEAR_END = 160;

/**
 * Whether the list was scrolled away from its end, and whether rows came
 * since. State changes only when either does, not on every scroll.
 */
function useLatest(count: number) {
  const [away, setAway] = useState(false);
  const [seen, setSeen] = useState(count);
  if (!away && seen !== count) setSeen(count);
  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    const far = contentSize.height - contentOffset.y - layoutMeasurement.height > NEAR_END;
    if (far !== away) setAway(far);
  };
  return { away, fresh: away && count > seen, onScroll };
}

/** A round button to the end of the conversation; a dot on it when more came. */
function JumpToLatest({ fresh, onPress }: { fresh: boolean; onPress(): void }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={styles.jump}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={fresh ? 'Go to the latest: there is more' : 'Go to the latest'}
        style={({ pressed }) => [styles.jumpButton, pressed ? styles.pressed : null]}
      >
        <ArrowDownIcon color={theme.text} />
      </Pressable>
      {fresh ? <View style={styles.freshDot} /> : null}
    </Animated.View>
  );
}

/** Under the last row while the agent works. */
function Working() {
  const styles = useStyles();
  return (
    <View style={styles.working}>
      <StatusDot status="working" size={8} />
      <Text style={styles.workingText}>Working…</Text>
    </View>
  );
}

/** The conversation fades out under the header and the composer instead of ending at a line. */
function Fade({ edge }: { edge: 'top' | 'bottom' }) {
  const theme = useTheme();
  const styles = useStyles();
  const id = `fade-${edge}`;
  return (
    <Svg style={[styles.fade, edge === 'top' ? styles.fadeTop : styles.fadeBottom]} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1={edge === 'top' ? '1' : '0'} x2="0" y2={edge === 'top' ? '0' : '1'}>
          <Stop offset="0" stopColor={theme.background} stopOpacity={0} />
          <Stop offset="1" stopColor={theme.background} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { ...type.footnote, color: theme.secondary, textAlign: 'center', paddingBottom: space.m },
  emptyTitle: { ...type.title, color: theme.text, textAlign: 'center', paddingBottom: space.xs },
  conversation: { flex: 1 },
  entries: { paddingHorizontal: space.l, paddingTop: space.l, paddingBottom: space.xl },
  fade: { position: 'absolute', left: 0, right: 0, height: space.l },
  fadeTop: { top: 0 },
  fadeBottom: { bottom: 0 },
  jump: { position: 'absolute', right: space.l, bottom: space.l },
  jumpButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.separator,
    elevation: 3,
    shadowColor: theme.text,
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  pressed: { backgroundColor: theme.raised },
  freshDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: theme.primary,
    borderWidth: 2,
    borderColor: theme.background,
  },
  working: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingTop: space.m },
  workingText: { ...type.footnote, color: theme.secondary },
  question: { paddingHorizontal: space.m, paddingBottom: space.s },
  title: { alignItems: 'center', maxWidth: 260 },
  titleText: { ...type.title, color: theme.text },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 1 },
  subtitleText: { ...type.caption, color: theme.secondary },
}));
