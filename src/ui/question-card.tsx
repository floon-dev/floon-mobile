// What an agent asks, with a button for each answer: the first, most
// often "Yes", stands out; the others follow, quieter.

import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Question } from '@/protocol';

import { makeStyles } from './styles';
import { radius, space, type } from './theme';

interface Props {
  question: Question;
  onAnswer(option: number): void;
  /** Shown above the question, e.g. which agent asks, on the home screen. */
  heading?: React.ReactNode;
}

export function QuestionCard({ question, onAnswer, heading }: Props) {
  const styles = useStyles();
  const answer = (option: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onAnswer(option);
  };
  return (
    <View style={styles.card}>
      {heading}
      {question.detail ? (
        <Text style={styles.detail} numberOfLines={6}>
          {question.detail}
        </Text>
      ) : null}
      <Text style={styles.question}>{question.text}</Text>
      <View style={styles.options}>
        {question.options.map((option, index) => (
          <Pressable
            key={option}
            accessibilityRole="button"
            onPress={() => answer(index)}
            style={({ pressed }) => [
              styles.option,
              index === 0 ? styles.primary : null,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={[styles.optionText, index === 0 ? styles.primaryText : null]} numberOfLines={2}>
              {option}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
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
    question: { ...type.question, color: theme.text },
    options: { gap: space.s },
    option: {
      borderRadius: radius.m,
      paddingVertical: space.m,
      paddingHorizontal: space.l,
      backgroundColor: theme.raised,
    },
    primary: { backgroundColor: theme.primary },
    pressed: { opacity: 0.7 },
    optionText: { ...type.callout, color: theme.text, textAlign: 'center' },
    primaryText: { color: theme.onPrimary, fontWeight: '600' },
}));
