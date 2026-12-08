// Pairing with a floon: scan the code floon shows (or paste its link),
// compare the code both show, and allow the phone in floon.

import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, Text, TextInput, View } from 'react-native';

import { pair, type Pairing, readInvite } from '@/floon/pairing';
import { Balloon } from '@/ui/balloon';
import { Button } from '@/ui/button';
import { CodeScanner } from '@/ui/code-scanner';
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
      setStage({ stage: 'scan', problem: 'This is not a pairing code of floon.' });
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
        <View style={styles.center}>
          <Balloon size={88} />
          <Text style={styles.title}>Paired with {stage.floon.name}</Text>
          <Text style={styles.text}>Its agents show on the home screen. Pair with floon on other computers the same way.</Text>
          <Button kind="primary" title="Done" onPress={() => router.back()} />
        </View>
      ) : null}
      {stage.stage === 'failed' ? (
        <View style={styles.center}>
          <Text style={styles.title}>Not paired</Text>
          <Text style={styles.text}>{stage.reason}</Text>
          <Button kind="primary" title="Try again" onPress={() => setStage({ stage: 'scan' })} />
        </View>
      ) : null}
    </ScrollView>
  );
}

function Scan({ onCode, problem }: { onCode(text: string): void; problem?: string }) {
  const styles = useStyles();
  const theme = useTheme();
  const [link, setLink] = useState('');
  return (
    <View style={styles.stack}>
      <Text style={styles.text}>
        In floon, open <Text style={styles.strong}>Phone</Text> in the status bar (or press Alt+P) and choose{' '}
        <Text style={styles.strong}>Pair a phone</Text>. Then scan the code it shows.
      </Text>
      <CodeScanner onCode={onCode} />
      {problem ? <Text style={styles.problem}>{problem}</Text> : null}
      <Text style={styles.label}>Or paste a pairing link</Text>
      <TextInput
        style={styles.input}
        value={link}
        onChangeText={setLink}
        placeholder="https://floon.dev/pair#1…"
        placeholderTextColor={theme.secondary}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="go"
        onSubmitEditing={() => onCode(link)}
      />
      <Button title="Pair" onPress={() => onCode(link)} disabled={link.trim() === ''} />
    </View>
  );
}

function Compare({ code, name }: { code: string; name: string }) {
  const styles = useStyles();
  return (
    <View style={styles.center}>
      <Text style={styles.text}>{name} shows a code too. Check that it is this one:</Text>
      <Text style={styles.code} accessibilityLabel={`Code ${code.split('').join(' ')}`}>
        {code}
      </Text>
      <Text style={styles.text}>If it is, allow this phone in floon. If not, deny it there: someone else is in between.</Text>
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
  content: { padding: space.xl, paddingBottom: space.xxl * 2, gap: space.xl },
  stack: { gap: space.l },
  center: { alignItems: 'center', gap: space.l, paddingTop: space.xl },
  title: { ...type.heading, color: theme.text, textAlign: 'center' },
  text: { ...type.body, color: theme.text, textAlign: 'center' },
  strong: { fontWeight: '600' },
  secondary: { ...type.callout, color: theme.secondary },
  label: { ...type.footnote, color: theme.secondary, marginTop: space.s },
  problem: { ...type.callout, color: theme.danger, textAlign: 'center' },
  input: {
    ...type.callout,
    color: theme.text,
    backgroundColor: theme.surface,
    borderRadius: radius.m,
    borderWidth: 1,
    borderColor: theme.separator,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
  },
  code: {
    fontFamily: FONTS.mono,
    fontSize: 44,
    letterSpacing: 4,
    color: theme.text,
    backgroundColor: theme.surface,
    borderRadius: radius.l,
    paddingHorizontal: space.xl,
    paddingVertical: space.l,
    overflow: 'hidden',
  },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingTop: space.s },
}));
