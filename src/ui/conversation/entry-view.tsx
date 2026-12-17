// One row of a conversation: the user's prompts as bubbles, faded while the
// agent has yet to take them, the agent's replies as Markdown, its tool calls
// as quiet rows that open to their output or the change they made, folded
// when several went well, and notes in between. A turn the agent finished ends with buttons to copy or share
// what it replied; a long press on a prompt copies or shares it.

import { useRecyclingState } from '@legendapp/list/react-native';
import { memo, type ReactNode, useEffect } from 'react';
import { Pressable, Share, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { Entry, FileChange, ToolState } from '@/protocol';
import { useCopy } from '@/ui/kit/copy';
import { CheckIcon, CopyIcon, ShareIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type Theme, type, useTheme, WAITING_OPACITY } from '@/ui/kit/theme';

import { type Item, type PromptEntry, type ToolsItem } from './conversation';
import { totals } from './diff';
import { DiffView } from './diff-view';
import { useKeepInPlace } from './list/keep-in-place';
import { MarkdownView } from './markdown-view';
import { MessageMenu } from './message-menu';
import { PromptFiles } from './prompt-files';
import { ToolImages } from './tool-images';
import { ToolStateIcon } from './tool-state-icon';

export const ItemView = memo(function ItemView({ item }: { item: Item }) {
  switch (item.type) {
    case 'tools':
      return <ToolsView tools={item.tools} />;
    case 'turn-end':
      return <TurnEnd text={item.text} />;
    // A prompt as it waits and once taken: the same view, which only fades in.
    case 'waiting':
      return <PromptView row={item.id} prompt={item.prompt} waiting />;
    case 'prompt':
      return <PromptView row={item.id} prompt={item} />;
    default:
      return <EntryView entry={item} />;
  }
});

function EntryView({ entry }: { entry: Entry }) {
  const styles = useStyles();
  switch (entry.type) {
    case 'reply':
      return <MarkdownView text={entry.text} />;
    case 'tool':
      return (
        <ToolView
          id={entry.id}
          name={entry.name}
          summary={entry.summary}
          state={entry.state}
          output={entry.output}
          change={entry.change}
          images={entry.images ?? 0}
          quiet
        />
      );
    case 'note':
      return (
        <Text style={styles.note}>
          {NOTES[entry.note]}
          {entry.text ? `: ${entry.text}` : ''}
        </Text>
      );
  }
}

/** How long a prompt the agent took takes to stop being faded. */
const TAKEN_FADE = 200;

/**
 * A prompt of the user's, as a bubble; while the agent has yet to take it
 * (`waiting`), faded. `row` names it in the list, waiting and once taken.
 */
function PromptView({ row, prompt, waiting = false }: { row: string; prompt: PromptEntry; waiting?: boolean }) {
  const styles = useStyles();
  return (
    // A row that shows another prompt now starts as that one is.
    <Faded key={row} faded={waiting} style={styles.promptRow}>
      {prompt.files?.length ? <PromptFiles files={prompt.files} /> : null}
      {prompt.text || prompt.images ? (
        <MessageMenu text={prompt.text} label={prompt.text || 'Images'}>
          <View style={styles.prompt}>
            {prompt.text ? <Text style={styles.promptText}>{prompt.text}</Text> : null}
            {prompt.images ? (
              <Text style={styles.images}>{prompt.images === 1 ? '1 image' : `${prompt.images} images`}</Text>
            ) : null}
          </View>
        </MessageMenu>
      ) : null}
    </Faded>
  );
}

/** Faded while `faded`, and fading in, on the UI thread, once it is not. */
function Faded({ faded, style, children }: { faded: boolean; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const opacity = useSharedValue(faded ? WAITING_OPACITY : 1);
  useEffect(() => {
    opacity.value = withTiming(faded ? WAITING_OPACITY : 1, { duration: TAKEN_FADE });
  }, [faded, opacity]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[style, fade]}>{children}</Animated.View>;
}

const NOTES = { compacted: 'Conversation compacted', interrupted: 'Interrupted', error: 'Error' } as const;

interface Tool {
  id: string;
  name: string;
  summary: string;
  state: ToolState;
  output?: string | null;
  change?: FileChange | null;
  /** How many images it returned, shown under it. */
  images: number;
  /** On its own in the conversation: a grey name that opens to the rest. */
  quiet?: boolean;
}

/**
 * A tool call: opens to what it changed in a file, else to what it returned;
 * the images it returned show under it. On its own, only its name shows,
 * grey, until it is opened.
 */
function ToolView({ id, name, summary, state, output, change, images, quiet }: Tool) {
  const styles = useStyles();
  const theme = useTheme();
  // The list reuses rows: what was opened stays with its tool call, not the row.
  const [open, setOpen] = useRecyclingState(false);
  const keepInPlace = useKeepInPlace();
  const shown = open || !quiet;
  return (
    <View style={styles.tool}>
      <Pressable
        disabled={!output && !change && (!quiet || !summary)}
        onPress={() => {
          keepInPlace();
          setOpen(!open);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.toolLine}
      >
        <View style={styles.toolMark}>
          <ToolStateIcon state={state} color={toolColor(theme, state)} />
        </View>
        <Text style={shown ? styles.toolName : styles.toolsTitle}>{name}</Text>
        {shown ? (
          // A file's path: its name, at the end, is what tells.
          <Text style={styles.toolSummary} numberOfLines={1} ellipsizeMode={change ? 'head' : 'tail'}>
            {summary}
          </Text>
        ) : null}
        {change ? <Counts added={change.added} removed={change.removed} /> : null}
      </Pressable>
      {open && change ? (
        <DiffView change={change} />
      ) : open && output ? (
        <Text style={styles.output} selectable>
          {output}
        </Text>
      ) : null}
      {images > 0 ? <ToolImages tool={id} count={images} /> : null}
    </View>
  );
}

/** How many lines were added and removed: `+12 −3`. */
function Counts({ added, removed }: { added: number; removed: number }) {
  const styles = useStyles();
  return (
    <Text style={styles.counts} accessibilityLabel={`${added} lines added, ${removed} removed`}>
      {added > 0 ? <Text style={styles.addedCount}>+{added}</Text> : null}
      {added > 0 && removed > 0 ? ' ' : null}
      {removed > 0 ? <Text style={styles.removedCount}>−{removed}</Text> : null}
    </Text>
  );
}

/** Tool calls that went well, in a quiet line that opens to each of them. */
function ToolsView({ tools }: { tools: ToolsItem['tools'] }) {
  const styles = useStyles();
  const theme = useTheme();
  const [open, setOpen] = useRecyclingState(false);
  const keepInPlace = useKeepInPlace();
  const changed = totals(tools.map((tool) => tool.change));
  return (
    <View style={styles.tool}>
      <Pressable
        onPress={() => {
          keepInPlace();
          setOpen(!open);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.toolLine}
      >
        <View style={styles.toolMark}>
          <ToolStateIcon state="done" color={theme.done} />
        </View>
        <Text style={[styles.toolsTitle, open ? styles.toolsTitleOpen : null]}>{tools.length} tool calls</Text>
        {changed.added + changed.removed > 0 ? <Counts added={changed.added} removed={changed.removed} /> : null}
      </Pressable>
      {open ? (
        <View style={styles.toolsOpen}>
          {tools.map((tool) => (
            <ToolView
              key={tool.id}
              id={tool.id}
              images={0}
              name={tool.name}
              summary={tool.summary}
              state={tool.state}
              output={tool.output}
              change={tool.change}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Copy or share all the agent replied in a turn. */
function TurnEnd({ text }: { text: string }) {
  const styles = useStyles();
  const theme = useTheme();
  const [copied, copy] = useCopy();
  return (
    <View style={styles.turnEnd}>
      <Pressable
        onPress={() => void copy(text)}
        accessibilityRole="button"
        accessibilityLabel={copied ? 'Copied' : 'Copy the reply'}
        hitSlop={8}
        style={({ pressed }) => [styles.action, pressed ? styles.pressed : null]}
      >
        {copied ? <CheckIcon color={theme.done} size={18} /> : <CopyIcon color={theme.secondary} />}
      </Pressable>
      <Pressable
        onPress={() => void Share.share({ message: text })}
        accessibilityRole="button"
        accessibilityLabel="Share the reply"
        hitSlop={8}
        style={({ pressed }) => [styles.action, pressed ? styles.pressed : null]}
      >
        <ShareIcon color={theme.secondary} />
      </Pressable>
    </View>
  );
}

function toolColor(theme: Theme, state: ToolState): string {
  switch (state) {
    case 'running':
      return theme.working;
    case 'done':
      return theme.done;
    case 'failed':
      return theme.danger;
    case 'denied':
      return theme.secondary;
  }
}

const useStyles = makeStyles((theme) => ({
  promptRow: { alignItems: 'flex-end', gap: space.s, paddingLeft: space.xxl + space.l },
  prompt: {
    flexShrink: 1,
    backgroundColor: theme.prompt,
    borderRadius: radius.l,
    paddingVertical: space.s + 2,
    paddingHorizontal: space.m + 2,
    gap: space.xs,
  },
  promptText: { ...type.body, color: theme.onPrompt },
  images: { ...type.caption, color: theme.onPrompt, opacity: 0.7 },
  tool: { gap: space.xs },
  toolLine: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  toolMark: { width: 14, alignItems: 'center' },
  toolName: { ...type.footnote, fontWeight: '600', color: theme.text },
  toolSummary: { ...type.code, flex: 1, color: theme.secondary },
  // Closed, a tool line is quiet: grey and not bold, as it is once opened.
  toolsTitle: { ...type.footnote, flex: 1, color: theme.secondary },
  toolsTitleOpen: { fontWeight: '600', color: theme.text },
  counts: { ...type.code, fontWeight: '600' },
  addedCount: { color: theme.done },
  removedCount: { color: theme.danger },
  output: {
    ...type.code,
    color: theme.code.text,
    backgroundColor: theme.code.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.code.border,
    borderRadius: radius.s,
    padding: space.s,
    marginLeft: 14 + space.s,
  },
  toolsOpen: { gap: space.s, marginLeft: 14 + space.s, marginTop: space.xs },
  turnEnd: { flexDirection: 'row', gap: space.xs, marginLeft: -space.s },
  action: { padding: space.s, borderRadius: radius.pill },
  pressed: { backgroundColor: theme.raised },
  note: { ...type.caption, color: theme.secondary, textAlign: 'center' },
}));
