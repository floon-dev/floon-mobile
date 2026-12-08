// One entry of a conversation: the user's prompts as bubbles, the agent's
// replies as text, its tool calls as quiet rows that open to their
// output, and notes in between.

import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Entry, ToolState } from '@/protocol';

import { makeStyles } from './styles';
import { radius, space, type Theme, type, useTheme } from './theme';

export const EntryView = memo(function EntryView({ entry }: { entry: Entry }) {
  const styles = useStyles();
  switch (entry.type) {
    case 'prompt':
      return (
        <View style={styles.promptRow}>
          <View style={styles.prompt}>
            <Text style={styles.promptText} selectable>
              {entry.text}
            </Text>
            {entry.images ? (
              <Text style={styles.images}>
                {entry.images === 1 ? '1 image' : `${entry.images} images`}
              </Text>
            ) : null}
          </View>
        </View>
      );
    case 'reply':
      return (
        <Text style={styles.reply} selectable>
          {entry.text}
        </Text>
      );
    case 'tool':
      return <ToolView name={entry.name} summary={entry.summary} state={entry.state} output={entry.output} />;
    case 'note':
      return <Text style={styles.note}>{NOTES[entry.note]}{entry.text ? `: ${entry.text}` : ''}</Text>;
  }
});

const NOTES = { compacted: 'Conversation compacted', interrupted: 'Interrupted', error: 'Error' } as const;

interface Tool {
  name: string;
  summary: string;
  state: ToolState;
  output?: string | null;
}

function ToolView({ name, summary, state, output }: Tool) {
  const styles = useStyles();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Pressable disabled={!output} onPress={() => setOpen(!open)} style={styles.tool}>
      <View style={styles.toolLine}>
        <Text style={[styles.toolMark, { color: toolColor(theme, state) }]}>{TOOL_MARKS[state]}</Text>
        <Text style={styles.toolName}>{name}</Text>
        <Text style={styles.toolSummary} numberOfLines={1}>
          {summary}
        </Text>
      </View>
      {open && output ? (
        <Text style={styles.output} selectable>
          {output}
        </Text>
      ) : null}
    </Pressable>
  );
}

const TOOL_MARKS: Record<ToolState, string> = { running: '●', done: '✓', failed: '✕', denied: '⊘' };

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
  promptRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingLeft: space.xxl + space.l },
  prompt: {
    flexShrink: 1,
    backgroundColor: theme.prompt,
    borderRadius: radius.l,
    borderBottomRightRadius: radius.s / 2,
    paddingVertical: space.s + 2,
    paddingHorizontal: space.m + 2,
    gap: space.xs,
  },
  promptText: { ...type.body, color: theme.onPrompt },
  images: { ...type.caption, color: theme.onPrompt, opacity: 0.7 },
  reply: { ...type.body, color: theme.text },
  tool: { gap: space.xs },
  toolLine: { flexDirection: 'row', alignItems: 'baseline', gap: space.s },
  toolMark: { ...type.footnote, width: 14, textAlign: 'center' },
  toolName: { ...type.footnote, fontWeight: '600', color: theme.text },
  toolSummary: { ...type.code, flex: 1, color: theme.secondary },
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
  note: { ...type.caption, color: theme.secondary, textAlign: 'center' },
}));
