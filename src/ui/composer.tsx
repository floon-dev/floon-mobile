// Where the user writes to an agent. While the agent works and nothing is
// written, the button stops it instead.

import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles } from './styles';
import { radius, space, type, useTheme } from './theme';

interface Props {
  working: boolean;
  onSend(text: string): void;
  onStop(): void;
}

export function Composer({ working, onSend, onStop }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  const [text, setText] = useState('');
  // Clear of the home indicator or gesture bar; the keyboard covers them.
  const { bottom } = useSafeAreaInsets();
  const written = text.trim().length > 0;
  const stop = working && !written;
  const press = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (stop) return onStop();
    onSend(text.trim());
    setText('');
  };
  return (
    <View style={[styles.bar, { paddingBottom: space.s + bottom }]}>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder={working ? 'Write the next prompt…' : 'Write a prompt…'}
        placeholderTextColor={theme.secondary}
        multiline
        accessibilityLabel="Prompt"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={stop ? 'Stop the agent' : 'Send'}
        disabled={!written && !stop}
        onPress={press}
        style={({ pressed }) => [
          styles.button,
          stop ? styles.stop : null,
          !written && !stop ? styles.disabled : null,
          pressed ? styles.pressed : null,
        ]}
      >
        <Text style={[styles.buttonText, stop ? styles.stopText : null]}>{stop ? '■' : '↑'}</Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.s,
    paddingHorizontal: space.m,
    paddingVertical: space.s,
    backgroundColor: theme.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.separator,
  },
  input: {
    ...type.body,
    flex: 1,
    maxHeight: 140,
    minHeight: 40,
    paddingHorizontal: space.m + 2,
    paddingTop: space.s + 1,
    paddingBottom: space.s + 1,
    borderRadius: radius.l + 2,
    backgroundColor: theme.surface,
    color: theme.text,
  },
  button: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stop: { backgroundColor: theme.text },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.7 },
  buttonText: { fontSize: 18, fontWeight: '700', color: theme.onPrimary },
  stopText: { color: theme.background },
}));
