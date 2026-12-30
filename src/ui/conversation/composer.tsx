// Where the user writes to an agent, with photos and files to send along.
// At rest a slim pill; while writing, a card that opens up: the text on
// top across its width, the buttons in a row below, as chat apps have it.
// While the agent works and nothing is written, the button stops it
// instead. Open, it shows the model the agent uses, to switch it.

import { Image } from 'expo-image';
import { type ComponentRef, use, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
// From gesture-handler: the side panel opens with a sideways swipe anywhere, and
// only a gesture-handler ScrollView scrolls sideways before it.
import { ScrollView } from 'react-native-gesture-handler';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Draft } from '@/phone/attachments';
import type { AgentAddress } from '@/phone/last-agent';
import { keepUnsent, unsentTo } from '@/phone/unsent';
import type { Attachment, AttachmentLimits } from '@/protocol';
import { tap } from '@/ui/kit/haptics';
import { CloseIcon, FileIcon, PlusIcon, SendIcon, StopIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { tell } from '@/ui/kit/tell';
import { DISABLED_OPACITY, PRESSED_OPACITY, radius, space, type, useTheme } from '@/ui/kit/theme';

import { AttachSheet } from './attach-sheet';
import { CloseKeyboard } from './list/keyboard';
import { ModelSheet } from './model-sheet';
import { useDrafts } from './use-drafts';
import { modelLabel, useModels } from './use-models';

interface Props {
  working: boolean;
  /** No agent to write to yet: what is written waits. */
  noAgent?: boolean;
  /** The agent written to, whose unsent text the composer keeps. */
  to: AgentAddress;
  /** What files floon takes with a prompt; none if not given. */
  limits?: AttachmentLimits;
  /** Sends a prompt: rejects if it was not sent, and what was written comes back. */
  onSend(text: string, attachments: Attachment[]): Promise<void>;
  onStop(): void;
}

export function Composer({ to, working, noAgent, limits, onSend, onStop }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  // What was written and not sent, and its files, come back when the conversation opens again.
  const [text, setShown] = useState(() => unsentTo(to));
  const setText = (written: string) => {
    setShown(written);
    keepUnsent(to, written);
  };
  const files = useDrafts(to, limits);
  const { drafts } = files;
  const [sheet, setSheet] = useState(false);
  const [sending, setSending] = useState(false);
  const [focused, setFocused] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const closeKeyboard = use(CloseKeyboard);
  // Clear of the home indicator or gesture bar; the keyboard covers them.
  const { bottom } = useSafeAreaInsets();
  const written = (text.trim().length > 0 || drafts.length > 0) && !noAgent;
  const stop = working && !written;
  // Open while writing, and while something waits to be sent.
  const open = focused || text.length > 0 || drafts.length > 0;
  const models = useModels(to, open && !noAgent);
  const [choosing, setChoosing] = useState(false);

  const press = async () => {
    tap();
    if (stop) return onStop();
    setSending(true);
    try {
      const attachments = await files.prepareAll();
      const sent = text.trim();
      // floon says nothing of a prompt it took: the field clears at once, and
      // what was written comes back if it was not sent, unless more is written.
      onSend(sent, attachments).catch((error: unknown) => {
        // Kept even if the conversation was left meanwhile.
        if (unsentTo(to).length === 0) setText(sent);
        tell('The prompt was not sent', error);
      });
      setText('');
      files.clear();
      // As chat apps do: once sent, the keyboard closes and the composer rests.
      if (closeKeyboard) closeKeyboard();
      else input.current?.blur();
    } catch (error) {
      tell('Could not send the files', error);
    } finally {
      setSending(false);
    }
  };

  const add = limits ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add a photo or file"
      disabled={sending}
      hitSlop={4}
      onPress={() => setSheet(true)}
      style={({ pressed }) => [styles.add, pressed ? styles.pressed : null]}
    >
      <PlusIcon color={theme.text} size={22} />
    </Pressable>
  ) : null;
  const model =
    models.model && models.current ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Model: ${modelLabel(models.model, models.current.effort)}`}
        hitSlop={4}
        onPress={() => setChoosing(true)}
        style={({ pressed }) => [styles.model, pressed ? styles.pressed : null]}
      >
        <Text style={styles.modelName} numberOfLines={1}>
          {modelLabel(models.model, models.current.effort)}
        </Text>
      </Pressable>
    ) : null;

  // At rest with nothing to send, the pill shows no button but Stop.
  const action =
    open || stop ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={stop ? 'Stop the agent' : 'Send'}
        disabled={(!written && !stop) || sending}
        onPress={press}
        style={({ pressed }) => [
          styles.button,
          stop ? styles.stop : null,
          !written && !stop ? styles.disabled : null,
          pressed ? styles.pressed : null,
        ]}
      >
        {sending ? (
          <ActivityIndicator color={theme.onPrimaryIcon} />
        ) : stop ? (
          <StopIcon color={theme.background} size={16} />
        ) : (
          <SendIcon color={theme.onPrimaryIcon} size={20} />
        )}
      </Pressable>
    ) : null;

  // The field keeps its place among its siblings in both shapes, so that
  // opening never takes the keyboard away.
  return (
    <View style={[styles.composer, { paddingBottom: space.s + bottom }]}>
      <Animated.View layout={LinearTransition.duration(180)} style={[styles.card, open ? styles.cardOpen : null]}>
        {drafts.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.drafts}>
            {drafts.map((draft) => (
              <DraftView key={draft.id} draft={draft} onRemove={() => files.remove(draft.id)} />
            ))}
          </ScrollView>
        ) : null}
        <View style={styles.line}>
          {open ? null : add}
          <TextInput
            // In landscape, Android would edit in a box over the whole screen.
            disableFullscreenUI
            ref={input}
            style={[styles.input, open ? styles.inputOpen : null]}
            value={text}
            onChangeText={setText}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={noAgent ? 'Waiting for the agent…' : working ? 'Write the next prompt…' : 'Write a prompt…'}
            placeholderTextColor={theme.secondary}
            multiline
            accessibilityLabel="Prompt"
          />
          {open ? null : action}
        </View>
        {open ? (
          <Animated.View entering={FadeIn.duration(150)} style={styles.buttons}>
            {add}
            {model}
            <View style={styles.spacer} />
            {action}
          </Animated.View>
        ) : null}
      </Animated.View>
      <AttachSheet
        open={sheet}
        onPick={(source) => {
          setSheet(false);
          void files.pick(source);
        }}
        onClose={() => setSheet(false)}
      />
      <ModelSheet
        open={choosing}
        models={models.models}
        current={models.current}
        onModel={models.chooseModel}
        onEffort={models.chooseEffort}
        onClose={() => setChoosing(false)}
      />
    </View>
  );
}

/** A photo or file chosen: a thumbnail, or its name, with ✕ to take it away. */
function DraftView({ draft, onRemove }: { draft: Draft; onRemove(): void }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.draft}>
      {draft.photo ? (
        <Image
          source={{ uri: draft.uri }}
          style={styles.thumbnail}
          contentFit="cover"
          accessibilityLabel={draft.name}
        />
      ) : (
        <View style={styles.file}>
          <FileIcon color={theme.secondary} size={20} />
          <Text style={styles.fileName} numberOfLines={2}>
            {draft.name}
          </Text>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${draft.name}`}
        hitSlop={8}
        onPress={onRemove}
        style={styles.remove}
      >
        <CloseIcon color={theme.background} size={12} />
      </Pressable>
    </View>
  );
}

/** The buttons' size, and the pill's height. */
const BUTTON = 40;
const PILL = 56;

/** A chosen photo's or file's height. */
const DRAFT = 64;

const useStyles = makeStyles((theme) => ({
  composer: { backgroundColor: theme.background, paddingTop: space.s, paddingHorizontal: space.m },
  card: {
    backgroundColor: theme.surface,
    borderRadius: PILL / 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.separator,
    paddingHorizontal: (PILL - BUTTON) / 2,
    paddingVertical: (PILL - BUTTON) / 2,
    overflow: 'hidden',
  },
  cardOpen: { borderRadius: radius.l + space.s, paddingTop: space.s },
  drafts: { gap: space.s, paddingHorizontal: space.xs, paddingBottom: space.s },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s },
  add: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.raised,
  },
  input: {
    ...type.body,
    flex: 1,
    maxHeight: 160,
    minHeight: BUTTON,
    paddingHorizontal: space.xs,
    paddingTop: Platform.OS === 'ios' ? space.s + 2 : space.s,
    paddingBottom: space.s,
    color: theme.text,
  },
  inputOpen: { paddingHorizontal: space.s, minHeight: BUTTON + space.s },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingTop: space.xs },
  model: {
    flexShrink: 1,
    height: BUTTON,
    justifyContent: 'center',
    borderRadius: radius.pill,
    paddingHorizontal: space.m,
    backgroundColor: theme.raised,
  },
  modelName: { ...type.footnote, color: theme.text },
  spacer: { flex: 1 },
  button: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: radius.pill,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stop: { backgroundColor: theme.text },
  disabled: { opacity: DISABLED_OPACITY },
  pressed: { opacity: PRESSED_OPACITY },
  draft: { paddingTop: space.xs, paddingRight: space.xs },
  thumbnail: { width: DRAFT, height: DRAFT, borderRadius: radius.m, backgroundColor: theme.raised },
  file: {
    width: DRAFT * 2,
    height: DRAFT,
    borderRadius: radius.m,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.separator,
    padding: space.s,
    gap: space.xs,
  },
  fileName: { ...type.caption, color: theme.text },
  remove: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.text,
    borderWidth: 2,
    borderColor: theme.surface,
  },
}));
