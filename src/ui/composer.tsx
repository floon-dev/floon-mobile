// Where the user writes to an agent, with photos and files to send along.
// At rest a slim pill; while writing, a card that opens up: the text on
// top across its width, the buttons in a row below, as chat apps have it.
// While the agent works and nothing is written, the button stops it
// instead.

import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Attachment } from '@/protocol';

import { AttachSheet, type Source } from './attach-sheet';
import {
  choosePhotos,
  chooseFiles,
  type Draft,
  MAX_BYTES,
  MAX_FILES,
  prepare,
  takePhoto,
  tooLarge,
} from './attachments';
import { CloseIcon, FileIcon, PlusIcon, SendIcon, StopIcon } from './icons';
import { makeStyles } from './styles';
import { radius, space, type, useTheme } from './theme';

interface Props {
  working: boolean;
  /** No agent to write to yet: what is written waits. */
  waiting?: boolean;
  /** Whether floon takes files with prompts. */
  attachable?: boolean;
  onSend(text: string, attachments: Attachment[]): void;
  onStop(): void;
}

export function Composer({ working, waiting, attachable, onSend, onStop }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  const [text, setText] = useState('');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [sheet, setSheet] = useState(false);
  const [sending, setSending] = useState(false);
  const [focused, setFocused] = useState(false);
  // Clear of the home indicator or gesture bar; the keyboard covers them.
  const { bottom } = useSafeAreaInsets();
  const written = (text.trim().length > 0 || drafts.length > 0) && !waiting;
  const stop = working && !written;
  // Open while writing, and while something waits to be sent.
  const open = focused || text.length > 0 || drafts.length > 0;

  const pick = async (source: Source) => {
    setSheet(false);
    const room = MAX_FILES - drafts.length;
    if (room <= 0) return Alert.alert(`At most ${MAX_FILES} files go with a prompt`);
    // iOS opens no picker while the sheet is still closing.
    if (Platform.OS === 'ios') await new Promise((done) => setTimeout(done, 350));
    try {
      const picked =
        source === 'camera'
          ? await takePhoto()
          : source === 'photos'
            ? await choosePhotos(room)
            : await chooseFiles(room);
      const large = tooLarge(picked);
      if (large.length > 0) {
        Alert.alert(
          large.length === 1 ? `${large[0].name} is too large` : 'Some files are too large',
          `Files go up to ${MAX_BYTES / 1024 / 1024} MB.`,
        );
      }
      const fitting = picked.filter((draft) => !large.includes(draft));
      if (fitting.length > 0) setDrafts((current) => [...current, ...fitting].slice(0, MAX_FILES));
    } catch (error) {
      Alert.alert('Could not add it', error instanceof Error ? error.message : String(error));
    }
  };

  const press = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (stop) return onStop();
    if (drafts.length === 0) {
      onSend(text.trim(), []);
      setText('');
      return;
    }
    setSending(true);
    try {
      const attachments = await Promise.all(drafts.map(prepare));
      onSend(text.trim(), attachments);
      setText('');
      setDrafts([]);
    } catch (error) {
      Alert.alert('Could not send the files', error instanceof Error ? error.message : String(error));
    } finally {
      setSending(false);
    }
  };

  const add = attachable ? (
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
              <DraftView
                key={draft.id}
                draft={draft}
                onRemove={() => setDrafts((current) => current.filter((each) => each.id !== draft.id))}
              />
            ))}
          </ScrollView>
        ) : null}
        <View style={styles.line}>
          {open ? null : add}
          <TextInput
            style={[styles.input, open ? styles.inputOpen : null]}
            value={text}
            onChangeText={setText}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={waiting ? 'Waiting for the agent…' : working ? 'Write the next prompt…' : 'Write a prompt…'}
            placeholderTextColor={theme.secondary}
            multiline
            accessibilityLabel="Prompt"
          />
          {open ? null : action}
        </View>
        {open ? (
          <Animated.View entering={FadeIn.duration(150)} style={styles.buttons}>
            {add}
            <View style={styles.spacer} />
            {action}
          </Animated.View>
        ) : null}
      </Animated.View>
      <AttachSheet open={sheet} onPick={(source) => void pick(source)} onClose={() => setSheet(false)} />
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
  buttons: { flexDirection: 'row', alignItems: 'center', paddingTop: space.xs },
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
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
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
