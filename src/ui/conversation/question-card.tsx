// What an agent asks, with a button for each answer and what it means,
// where the agent says. One answer is given with a press: the first, most
// often "Yes", stands out. Where several may be chosen, presses tick them,
// and Send gives them together. Where the agent takes an answer of the
// user's own, a last row opens a field for it, sent with Send, beside the
// answers ticked. Once sent, the answers fade until the next question
// comes: pressed again, they would answer it.

import { useEffect, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import type { Reply } from '@/floon/actions';
import type { Question } from '@/protocol';
import { Button } from '@/ui/kit/button';
import { tap } from '@/ui/kit/haptics';
import { CheckIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { DISABLED_OPACITY, PRESSED_OPACITY, radius, space, type, useTheme } from '@/ui/kit/theme';
import { questionPlace } from '@/ui/words';

/** How long an answer sent may take to bring the next question, before the answers may be pressed again. */
const ANSWER_TAKES = 4000;

interface Props {
  question: Question;
  /** Gives the answers chosen, and the one written, where the question takes them; rejects if they were not sent. */
  onAnswer(reply: Reply): Promise<void>;
  /** Shown above the question, e.g. which agent asks, on the home screen. */
  heading?: React.ReactNode;
  /** The tallest the answers may be; they scroll beyond. */
  maxAnswersHeight?: number;
}

export function QuestionCard({ question, onAnswer, heading, maxAnswersHeight }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  // The answers ticked, and the one written, of this question: another starts with none.
  const [ticked, setTicked] = useState<{ id: string; chosen: number[] }>({ id: question.id, chosen: [] });
  const chosen = ticked.id === question.id ? ticked.chosen : [];
  const [writing, setWriting] = useState<{ id: string; text: string } | null>(null);
  const written = writing?.id === question.id ? writing.text : null;
  // The question last answered, while its answer goes.
  const [sent, setSent] = useState<string | null>(null);
  const answering = sent === question.id;
  useEffect(() => {
    if (!answering) return;
    const wait = setTimeout(() => setSent(null), ANSWER_TAKES);
    return () => clearTimeout(wait);
  }, [answering]);
  const give = (reply: Reply) => {
    if (answering) return;
    setSent(question.id);
    attempt('The answer was not sent', () =>
      onAnswer(reply).catch((error: unknown) => {
        setSent(null);
        throw error;
      }),
    );
  };
  const press = (option: number) => {
    tap();
    if (!question.several) return give({ chosen: [option] });
    const next = chosen.includes(option) ? chosen.filter((each) => each !== option) : [...chosen, option];
    setTicked({ id: question.id, chosen: next.sort((a, b) => a - b) });
  };
  const text = written?.trim() ?? '';
  const reply: Reply = { chosen: question.several ? chosen : [], ...(text ? { written: text } : {}) };
  const send = () => {
    // The field goes with the question; the keyboard would move on to the prompt.
    Keyboard.dismiss();
    give(reply);
  };
  const place = questionPlace(question.header, question.part);
  return (
    <View style={styles.card}>
      {heading}
      {question.detail ? (
        <Text style={styles.detail} numberOfLines={6}>
          {question.detail}
        </Text>
      ) : null}
      {place ? <Text style={styles.place}>{place}</Text> : null}
      <Text style={styles.question}>{question.text}</Text>
      <ScrollView
        style={[{ maxHeight: maxAnswersHeight }, answering ? styles.answering : null]}
        contentContainerStyle={styles.options}
        pointerEvents={answering ? 'none' : 'auto'}
        nestedScrollEnabled
      >
        {question.options.map((option, index) => {
          const description = question.descriptions?.[index];
          const on = chosen.includes(index);
          // One answer: the first stands out. Several: their boxes show those ticked.
          const primary = !question.several && index === 0;
          return (
            <Pressable
              key={`${index}-${option}`}
              accessibilityRole={question.several ? 'checkbox' : 'button'}
              accessibilityState={question.several ? { checked: on } : undefined}
              onPress={() => press(index)}
              style={({ pressed }) => [styles.option, primary ? styles.primary : null, pressed ? styles.pressed : null]}
            >
              {question.several ? (
                <View style={[styles.box, on ? styles.boxOn : null]}>
                  {on ? <CheckIcon color={theme.primary} size={14} /> : null}
                </View>
              ) : null}
              <View style={styles.answer}>
                <Text
                  style={[
                    styles.optionText,
                    question.several ? styles.tickableText : null,
                    primary ? styles.primaryText : null,
                  ]}
                >
                  {option}
                </Text>
                {description ? (
                  <Text
                    style={[
                      styles.description,
                      question.several ? styles.tickableText : null,
                      primary ? styles.primaryDescription : null,
                    ]}
                  >
                    {description}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
        })}
        {question.own_answer ? (
          <OwnAnswer
            text={written}
            onChange={(text) => setWriting({ id: question.id, text })}
            onSend={() => (text ? send() : undefined)}
          />
        ) : null}
      </ScrollView>
      {question.several || written !== null ? (
        <Button
          title="Send"
          kind="primary"
          disabled={answering || (reply.chosen.length === 0 && !reply.written)}
          onPress={send}
        />
      ) : null}
    </View>
  );
}

/** The row of an answer of the user's own: pressed, a field for it; `text` is `null` while closed. */
function OwnAnswer({ text, onChange, onSend }: { text: string | null; onChange(text: string): void; onSend(): void }) {
  const styles = useStyles();
  const theme = useTheme();
  if (text === null) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          tap();
          onChange('');
        }}
        style={({ pressed }) => [styles.option, pressed ? styles.pressed : null]}
      >
        <Text style={[styles.optionText, styles.own]}>Write your own…</Text>
      </Pressable>
    );
  }
  return (
    <TextInput
      // In landscape, Android would edit in a box over the whole screen.
      disableFullscreenUI
      autoFocus
      style={[styles.option, styles.ownInput]}
      value={text}
      onChangeText={onChange}
      onSubmitEditing={onSend}
      submitBehavior="blurAndSubmit"
      returnKeyType="send"
      placeholder="Your answer"
      placeholderTextColor={theme.secondary}
      accessibilityLabel="Your answer"
    />
  );
}

const useStyles = makeStyles((theme) => ({
  card: {
    backgroundColor: theme.surface,
    borderRadius: radius.l,
    padding: space.l,
    gap: space.m,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.needs,
  },
  detail: {
    ...type.code,
    color: theme.code.text,
    backgroundColor: theme.code.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.code.border,
    borderRadius: radius.s,
    padding: space.m,
  },
  place: { ...type.caption, color: theme.secondary },
  question: { ...type.question, color: theme.text },
  options: { gap: space.s },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    borderRadius: radius.m,
    paddingVertical: space.m,
    paddingHorizontal: space.l,
    backgroundColor: theme.raised,
  },
  primary: { backgroundColor: theme.primary },
  pressed: { opacity: PRESSED_OPACITY },
  answer: { flex: 1, gap: space.xs },
  optionText: { ...type.callout, color: theme.text, textAlign: 'center' },
  tickableText: { textAlign: 'left' },
  primaryText: { color: theme.onPrimary, fontWeight: '600' },
  description: { ...type.footnote, color: theme.secondary, textAlign: 'center' },
  primaryDescription: { color: theme.onPrimary },
  box: {
    width: 20,
    height: 20,
    borderRadius: radius.s,
    borderWidth: 1.5,
    borderColor: theme.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { borderColor: theme.primary },
  own: { color: theme.secondary },
  answering: { opacity: DISABLED_OPACITY },
  ownInput: { ...type.callout, color: theme.text },
}));
