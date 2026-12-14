// The stages of pairing with a floon, or joining a session someone
// shares, as the pairing screen shows them: the steps and the scanner, the
// name to go by, the code to compare, waiting, and how it ended.

import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { Balloon } from '@/ui/kit/balloon';
import { Button } from '@/ui/kit/button';
import { MachineIcon, PeopleIcon, SendIcon } from '@/ui/kit/icons';
import { Group, ListRow } from '@/ui/kit/list';
import { makeStyles } from '@/ui/kit/styles';
import { PRESSED_OPACITY, radius, space, type, useTheme } from '@/ui/kit/theme';

import { CodeScanner } from './code-scanner';

const STEPS = [
  { label: 'Start the floon terminal', detail: 'Open floon on your computer. No floon yet? Get it at floon.dev' },
  { label: 'Press Alt+P in floon', detail: 'Or click “Phone” in its status bar' },
  { label: 'Choose “Pair a phone”', detail: 'floon shows a code to scan' },
];

interface ScanProps {
  onCode(text: string): void;
  problem?: string;
  /** Joining someone's session: no steps, as they have the link. */
  join?: boolean;
}

export function Scan({ onCode, problem, join }: ScanProps) {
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
          {join ? (
            <PeopleIcon color={theme.primaryInk} size={30} />
          ) : (
            <MachineIcon color={theme.primaryInk} size={30} />
          )}
        </View>
        <Text style={styles.title}>{join ? 'Join a session' : 'Pair with floon'}</Text>
        <Text style={styles.secondary}>
          {join ? 'Scan the code they show you, or paste their link.' : 'Its agents then show on this phone.'}
        </Text>
      </View>
      {join ? null : (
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
      )}
      {problem ? <Text style={styles.problem}>{problem}</Text> : null}
      <CodeScanner onCode={onCode} />
      {pasting ? (
        <View style={styles.paste}>
          <TextInput
            // In landscape, Android would edit in a box over the whole screen.
            disableFullscreenUI
            style={styles.input}
            value={link}
            onChangeText={setLink}
            placeholder={join ? 'https://floon.dev/join#1…' : 'https://floon.dev/pair#1…'}
            placeholderTextColor={theme.secondary}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            keyboardType="url"
            returnKeyType="go"
            onSubmitEditing={send}
            accessibilityLabel={join ? 'Link' : 'Pairing link'}
          />
          <Pressable
            onPress={send}
            disabled={link.trim() === ''}
            accessibilityRole="button"
            accessibilityLabel={join ? 'Join' : 'Pair'}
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
          <Text style={styles.insteadText}>{join ? 'Paste a link instead' : 'Paste a pairing link instead'}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function Compare({ code, name, join }: { code: string; name: string; join?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.stack}>
      <View style={styles.hero}>
        <Text style={styles.title}>Check the code</Text>
        <Text style={styles.secondary}>
          {join
            ? 'They see a code too. They let you in if it matches.'
            : `${name} shows a code too. It must be this one.`}
        </Text>
      </View>
      <View style={styles.codeCard}>
        <Text style={styles.code} accessibilityLabel={`Code ${code.split('').join(' ')}`}>
          {code}
        </Text>
      </View>
      {join ? null : (
        <Group>
          <ListRow label="Same code" detail="Choose “Allow” in floon" />
          <ListRow label="Another code" detail="Choose “Deny”: someone else is in between" last />
        </Group>
      )}
      <Waiting text={join ? 'Waiting to be let in…' : 'Waiting for floon…'} />
    </View>
  );
}

/** What the user goes by in sessions they join: asked once, kept on the phone. */
export function Name({ onName, longest }: { onName(name: string): void; longest: number }) {
  const styles = useStyles();
  const theme = useTheme();
  const [name, setName] = useState('');
  const ready = name.trim() !== '';
  const done = () => {
    if (ready) onName(name.trim());
  };
  return (
    <View style={styles.stack}>
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <PeopleIcon color={theme.primaryInk} size={30} />
        </View>
        <Text style={styles.title}>What’s your name?</Text>
        <Text style={styles.secondary}>The others in the session see it.</Text>
      </View>
      <TextInput
        disableFullscreenUI
        style={styles.name}
        value={name}
        onChangeText={setName}
        placeholder="Your name"
        placeholderTextColor={theme.secondary}
        autoCapitalize="words"
        autoComplete="name"
        autoFocus
        maxLength={longest}
        returnKeyType="next"
        onSubmitEditing={done}
        accessibilityLabel="Your name"
      />
      <Button kind="primary" title="Continue" onPress={done} disabled={!ready} />
    </View>
  );
}

export function Waiting({ text }: { text: string }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.waiting}>
      <ActivityIndicator color={theme.primaryInk} />
      <Text style={styles.secondary}>{text}</Text>
    </View>
  );
}

/** How pairing ended: a picture, what happened, and the one way on. */
export function Outcome(props: { paired: boolean; title: string; text: string; action: string; onAction(): void }) {
  const styles = useStyles();
  return (
    <View style={styles.stack}>
      <View style={styles.hero}>
        {props.paired ? <Balloon size={88} /> : null}
        <Text style={styles.title}>{props.title}</Text>
        <Text style={styles.secondary}>{props.text}</Text>
      </View>
      <Button kind="primary" title={props.action} onPress={props.onAction} />
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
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
  pressed: { opacity: PRESSED_OPACITY },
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
  code: { ...type.display, color: theme.text },
  name: {
    ...type.body,
    minHeight: 52,
    color: theme.text,
    backgroundColor: theme.surface,
    borderRadius: radius.l,
    paddingHorizontal: space.l,
  },
  waiting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s, paddingTop: space.s },
}));
