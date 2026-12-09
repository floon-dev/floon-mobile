// Pairing with a floon: scan the code floon shows (or paste its link),
// compare the code both show, and allow the phone in floon.

import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { pair, type Pairing, readInvite } from '@/floon/pairing';
import { Balloon } from '@/ui/balloon';
import { Button } from '@/ui/button';
import { CodeScanner } from '@/ui/code-scanner';
import { MachineIcon, SendIcon } from '@/ui/icons';
import { Group, ListRow } from '@/ui/settings-list';
import { makeStyles } from '@/ui/styles';
import { FONTS, radius, space, type, useTheme } from '@/ui/theme';

type Stage = { stage: 'scan'; problem?: string } | Pairing;

export default function Pair() {
  const styles = useStyles();
  const [stage, setStage] = useState<Stage>({ stage: 'scan' });
  const cancel = useRef<(() => void) | null>(null);
  // Leaving the screen ends a pairing still going on.
  useEffect(() => () => cancel.current?.(), []);

  const start = useCallback((text: string) => {
    const invite = readInvite(text);
    if (!invite) {
      setStage({ stage: 'scan', problem: "That's not a pairing code from floon." });
      return;
    }
    cancel.current?.();
    cancel.current = pair(invite, (pairing) => {
      if (pairing.stage === 'paired' && Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      if (pairing.stage === 'paired' || pairing.stage === 'failed') cancel.current = null;
      setStage(pairing);
    });
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {stage.stage === 'scan' ? <Scan onCode={start} problem={stage.problem} /> : null}
      {stage.stage === 'connecting' ? <Waiting text="Reaching floon…" /> : null}
      {stage.stage === 'compare' ? <Compare code={stage.code} name={stage.name} /> : null}
      {stage.stage === 'paired' ? (
        <View style={styles.stack}>
          <View style={styles.hero}>
            <Balloon size={88} />
            <Text style={styles.title}>Paired with {stage.floon.name}</Text>
            <Text style={styles.secondary}>Its agents now show in the side panel.</Text>
          </View>
          <Button kind="primary" title="Done" onPress={() => router.back()} />
        </View>
      ) : null}
      {stage.stage === 'failed' ? (
        <View style={styles.stack}>
          <View style={styles.hero}>
            <Text style={styles.title}>Not paired</Text>
            <Text style={styles.secondary}>{stage.reason}</Text>
          </View>
          <Button kind="primary" title="Try again" onPress={() => setStage({ stage: 'scan' })} />
        </View>
      ) : null}
    </ScrollView>
  );
}

const STEPS = [
  { label: 'Start floon in a terminal', detail: 'On the computer or server to add' },
  { label: 'Press Alt+P in floon', detail: 'Or click “Phone” in its status bar' },
  { label: 'Choose “Pair a phone”', detail: 'floon shows a code to scan' },
];

function Scan({ onCode, problem }: { onCode(text: string): void; problem?: string }) {
  const styles = useStyles();
  const theme = useTheme();
  const [pasting, setPasting] = useState(false);
  const [link, setLink] = useState('');
  const send = () => {
    if (link.trim()) onCode(link);
  };
  return (
    <View style={styles.stack}>
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <MachineIcon color={theme.primaryInk} size={30} />
        </View>
        <Text style={styles.title}>Pair with floon</Text>
        <Text style={styles.secondary}>Its agents then show on this phone.</Text>
      </View>
      <Group>
        {STEPS.map((step, index) => (
          <ListRow
            key={step.label}
            icon={<Text style={styles.step}>{index + 1}</Text>}
            label={step.label}
            detail={step.detail}
            last={index === STEPS.length - 1}
          />
        ))}
      </Group>
      {problem ? <Text style={styles.problem}>{problem}</Text> : null}
      <CodeScanner onCode={onCode} />
      {pasting ? (
        <View style={styles.paste}>
          <TextInput
            style={styles.input}
            value={link}
            onChangeText={setLink}
            placeholder="https://floon.dev/pair#1…"
            placeholderTextColor={theme.secondary}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            keyboardType="url"
            returnKeyType="go"
            onSubmitEditing={send}
            accessibilityLabel="Pairing link"
          />
          <Pressable
            onPress={send}
            disabled={link.trim() === ''}
            accessibilityRole="button"
            accessibilityLabel="Pair"
            style={({ pressed }) => [
              styles.go,
              link.trim() === '' ? styles.goOff : null,
              pressed ? styles.pressed : null,
            ]}
          >
            <SendIcon color={link.trim() === '' ? theme.secondary : theme.onPrimary} size={20} />
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => setPasting(true)}
          accessibilityRole="button"
          hitSlop={8}
          style={({ pressed }) => [styles.instead, pressed ? styles.pressed : null]}
        >
          <Text style={styles.insteadText}>Paste a pairing link instead</Text>
        </Pressable>
      )}
    </View>
  );
}

function Compare({ code, name }: { code: string; name: string }) {
  const styles = useStyles();
  return (
    <View style={styles.stack}>
      <View style={styles.hero}>
        <Text style={styles.title}>Check the code</Text>
        <Text style={styles.secondary}>{name} shows a code too. It must be this one.</Text>
      </View>
      <View style={styles.codeCard}>
        <Text style={styles.code} accessibilityLabel={`Code ${code.split('').join(' ')}`}>
          {code}
        </Text>
      </View>
      <Group>
        <ListRow label="Same code" detail="Choose “Allow” in floon" />
        <ListRow label="Another code" detail="Choose “Deny”: someone else is in between" last />
      </Group>
      <Waiting text="Waiting for floon…" />
    </View>
  );
}

function Waiting({ text }: { text: string }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.waiting}>
      <ActivityIndicator color={theme.primaryInk} />
      <Text style={styles.secondary}>{text}</Text>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  content: { padding: space.l, paddingBottom: space.xxl * 2, gap: space.xl },
  stack: { gap: space.l },
  hero: { alignItems: 'center', gap: space.s, paddingTop: space.m, paddingBottom: space.s },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.surface,
    marginBottom: space.xs,
  },
  step: { ...type.callout, fontWeight: '700', color: theme.primaryInk },
  paste: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  go: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primary,
  },
  goOff: { backgroundColor: theme.surface },
  pressed: { opacity: 0.7 },
  instead: { alignSelf: 'center', paddingVertical: space.s },
  insteadText: { ...type.callout, fontWeight: '500', color: theme.primaryInk },
  title: { ...type.heading, color: theme.text, textAlign: 'center' },
  secondary: { ...type.callout, color: theme.secondary, textAlign: 'center' },
  codeCard: { alignItems: 'center', paddingVertical: space.xl, borderRadius: radius.l, backgroundColor: theme.surface },
  problem: { ...type.callout, color: theme.danger, textAlign: 'center' },
  input: {
    ...type.callout,
    flex: 1,
    minHeight: 48,
    color: theme.text,
    backgroundColor: theme.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space.l,
  },
  code: {
    fontFamily: FONTS.mono,
    fontSize: 44,
    letterSpacing: 4,
    color: theme.text,
  },
  waiting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s, paddingTop: space.s },
}));
