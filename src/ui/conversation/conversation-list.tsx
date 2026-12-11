// A conversation, scrolled to its end: rows that did not change are not
// drawn again, it fades out under the header and the composer, a button
// goes back to the latest when the user scrolled away, and scrolled back
// to its start, it reads what came before. A prompt sent from here shows
// at its top, with room below for the reply, as chat apps have it.

import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { type RefObject, useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import type { Conversation, Entry, PaneId } from '@/protocol';
import { StatusDot } from '@/ui/agents/status-dot';
import { Button } from '@/ui/kit/button';
import { Contained } from '@/ui/kit/crash-view';
import { ArrowDownIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type, useTheme } from '@/ui/kit/theme';

import { conversationItems, type Item } from './conversation';
import { ItemView } from './entry-view';
import { ShownMachine } from './prompt-files';
import { ShownSession } from './tool-images';
import { type EarlierEntries, useEarlier } from './use-earlier';

interface Props {
  machine: string;
  pane: PaneId;
  conversation: Conversation;
  /** The agent works: a row under the last says so. */
  working: boolean;
  /** How many prompts were sent from this screen: the next to come shows at the top. */
  sent: number;
}

export function ConversationList({ machine, pane, conversation, working, sent }: Props) {
  const styles = useStyles();
  const items = useItems(conversation.entries, working);
  const list = useRef<FlashListRef<Item>>(null);
  // How tall the footer is, below the last row.
  const footer = useRef(0);
  const latest = useLatest(items.at(-1)?.id);
  const top = useSentOnTop(list, items, sent);
  const earlier = useEarlier(machine, pane, conversation);
  const session = useMemo(() => ({ pane, session: conversation.session }), [pane, conversation.session]);
  return (
    <ShownMachine value={machine}>
      <ShownSession value={session}>
        <View style={styles.conversation}>
          <FlashList
            ref={list}
            data={items}
            keyExtractor={(item) => item.id}
            getItemType={(item) => item.type}
            renderItem={({ item }) => (
              // A row that cannot be drawn, say of Markdown the app does not expect, takes only itself down.
              <Contained of={item}>
                <ItemView item={item} />
              </Contained>
            )}
            ItemSeparatorComponent={Gap}
            contentContainerStyle={styles.entries}
            // While a prompt sent from here is held at the top, the list keeps its end in place no more:
            // a row that ends there, as "Working…" does, would move it.
            maintainVisibleContentPosition={{
              disabled: top.holding,
              startRenderingFromBottom: true,
              autoscrollToBottomThreshold: top.pinned ? undefined : 0.2,
            }}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            onScroll={(event) => {
              latest.onScroll(event);
              top.onScroll(event);
            }}
            onContentSizeChange={top.onContentSizeChange}
            onScrollBeginDrag={top.onScrollBeginDrag}
            // Scroll events come at most every 100 ms: where the list stops counts too.
            onScrollEndDrag={latest.onScroll}
            onMomentumScrollEnd={latest.onScroll}
            scrollEventThrottle={100}
            onStartReached={earlier.more}
            onStartReachedThreshold={START_NEAR}
            ListHeaderComponent={<Before earlier={earlier} />}
            ListFooterComponent={
              <View onLayout={(event) => (footer.current = event.nativeEvent.layout.height)}>
                {working ? <Working /> : null}
                <View style={{ height: top.room }} />
                {/* In the list's content, not its padding: scrollToEnd stops short of padding. */}
                <View style={styles.end} />
              </View>
            }
          />
          <Fade edge="top" />
          <Fade edge="bottom" />
          {latest.away ? (
            <JumpToLatest
              fresh={latest.fresh}
              // To the last row and the footer below it in one go: FlashList's scrollToEnd
              // stops at the last row, then moves again by the footer.
              onPress={() =>
                list.current?.scrollToIndex({
                  index: items.length - 1,
                  animated: true,
                  viewPosition: 1,
                  viewOffset: footer.current,
                })
              }
            />
          ) : null}
        </View>
      </ShownSession>
    </ShownMachine>
  );
}

/** How near its start, in screens, the list reads the entries before: soon enough that they are there when reached. */
const START_NEAR = 1.5;

/** Above the first entry: what came before is being read, could not be, or is only in floon. */
function Before({ earlier }: { earlier: EarlierEntries }) {
  const styles = useStyles();
  const theme = useTheme();
  switch (earlier.state) {
    case 'none':
      return null;
    case 'only-in-floon':
      return <Text style={styles.empty}>Earlier entries are only in floon</Text>;
    case 'failed':
      return (
        <View style={styles.before}>
          <Text style={styles.empty}>The earlier entries were not read</Text>
          <Button title="Try again" kind="plain" onPress={earlier.retry} />
        </View>
      );
    default:
      return (
        <View style={styles.before}>
          <ActivityIndicator color={theme.secondary} />
        </View>
      );
  }
}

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

/** How far below the header a prompt sent from here stops. */
const PROMPT_TOP = space.l;

/**
 * Room kept beyond what the prompt needs, more than the "Working…" row:
 * when that row ends, the list does not become too short for a moment,
 * which would move it.
 */
const SPARE_ROOM = 120;

/** How long the list takes to scroll a sent prompt to the top. */
const ARRIVING = 600;

/**
 * A prompt sent from here, once floon shows it, scrolls to the top, and
 * as much room under the last row as it takes to stay there while the
 * reply is shorter than the screen. The list then no longer follows its
 * end, until the next prompt.
 */
function useSentOnTop(list: RefObject<FlashListRef<Item> | null>, items: Item[], sent: number) {
  const lastPrompt = items.findLast((item) => item.type === 'prompt')?.id;
  // The last prompt when one was sent: the one after it is the one sent.
  const [awaited, setAwaited] = useState<{ sent: number; after: string | undefined }>({ sent, after: lastPrompt });
  const [pinned, setPinned] = useState<string>();
  // Held at the top until the user scrolls: the list then keeps nothing else in place.
  const [holding, setHolding] = useState(false);
  const [room, setRoom] = useState(0);
  const scrolled = useRef<string>(undefined);
  // Whether the user scrolled since: then the list is theirs again.
  const dragged = useRef(false);
  // While the list scrolls to the prompt, it is on its way, not moved.
  const arriving = useRef(false);
  if (awaited.sent !== sent) setAwaited({ sent, after: lastPrompt });
  else if (awaited.after !== lastPrompt && lastPrompt !== undefined && pinned !== lastPrompt && sent > 0) {
    setAwaited({ sent, after: lastPrompt });
    setPinned(lastPrompt);
    setHolding(true);
  }
  const index = pinned ? items.findIndex((item) => item.id === pinned) : -1;
  /** Where the list stands with the prompt at its top, once laid out. */
  const place = useCallback(() => {
    const ref = list.current;
    const layout = index >= 0 ? ref?.getLayout(index) : undefined;
    return ref && layout ? { ref, at: ref.getFirstItemOffset() + layout.y - PROMPT_TOP } : undefined;
  }, [list, index]);
  /** Back to the prompt, if the list moved without the user: rows that end, as "Working…" does, move it. */
  const hold = useCallback(
    (offset: number) => {
      const found = place();
      if (!found || scrolled.current !== pinned || dragged.current || arriving.current) return;
      if (Math.abs(offset - found.at) > 1) found.ref.scrollToOffset({ offset: found.at, animated: false });
    },
    [place, pinned],
  );
  const onContentSizeChange = useCallback(
    (_: number, height: number) => {
      const found = place();
      if (!found) return;
      const { ref, at } = found;
      // The list must reach a screen below the prompt's place; the room makes up what the rows do not.
      const wanted = Math.max(0, Math.round(at + ref.getWindowSize().height - (height - room))) + SPARE_ROOM;
      if (Math.abs(wanted - room) > 1) return setRoom(wanted);
      if (scrolled.current === pinned) return hold(ref.getAbsoluteLastScrollOffset());
      scrolled.current = pinned;
      dragged.current = false;
      arriving.current = true;
      setTimeout(() => {
        arriving.current = false;
      }, ARRIVING);
      ref.scrollToOffset({ offset: at, animated: true });
    },
    [place, hold, pinned, room],
  );
  const onScroll = useCallback(
    ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => hold(nativeEvent.contentOffset.y),
    [hold],
  );
  const onScrollBeginDrag = useCallback(() => {
    dragged.current = true;
    setHolding(false);
  }, []);
  return { pinned: pinned !== undefined, holding, room, onContentSizeChange, onScroll, onScrollBeginDrag };
}

/** How far from the end the list may be and still count as there. */
const NEAR_END = 160;

/**
 * Whether the list was scrolled away from its end, and whether rows came
 * since, after `last`: those read before the first do not count. State
 * changes only when either does, not on every scroll.
 */
function useLatest(last: string | undefined) {
  const [away, setAway] = useState(false);
  const [seen, setSeen] = useState(last);
  if (!away && seen !== last) setSeen(last);
  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    const far = contentSize.height - contentOffset.y - layoutMeasurement.height > NEAR_END;
    if (far !== away) setAway(far);
  };
  return { away, fresh: away && last !== seen, onScroll };
}

/** A round button to the end of the conversation; a dot on it when more came. */
function JumpToLatest({ fresh, onPress }: { fresh: boolean; onPress(): void }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    // Across the bottom, the button in the middle: only the button takes touches.
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(150)}
      style={styles.jump}
      pointerEvents="box-none"
    >
      <View>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={fresh ? 'Go to the latest: there is more' : 'Go to the latest'}
          style={({ pressed }) => [styles.jumpButton, pressed ? styles.pressed : null]}
        >
          <ArrowDownIcon color={theme.text} />
        </Pressable>
        {fresh ? <View style={styles.freshDot} /> : null}
      </View>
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

/** The round button to the latest, across. */
const JUMP_SIZE = 40;

const useStyles = makeStyles((theme) => ({
  conversation: { flex: 1 },
  entries: { paddingHorizontal: space.l, paddingTop: space.l },
  end: { height: space.xl },
  empty: { ...type.footnote, color: theme.secondary, textAlign: 'center', paddingBottom: space.m },
  before: { alignItems: 'center', paddingBottom: space.l },
  fade: { position: 'absolute', left: 0, right: 0, height: space.l },
  fadeTop: { top: 0 },
  fadeBottom: { bottom: 0 },
  jump: { position: 'absolute', left: 0, right: 0, bottom: space.l, alignItems: 'center' },
  // A shadow of its own shape: Android's elevation is drawn from a rougher
  // outline, an octagon that shows while the button fades.
  jumpButton: {
    width: JUMP_SIZE,
    height: JUMP_SIZE,
    borderRadius: JUMP_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.separator,
    boxShadow: [{ offsetX: 0, offsetY: 2, blurRadius: 6, color: theme.shadow }],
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
}));
