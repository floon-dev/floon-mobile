// An agent: its conversation, what it asks, and the prompt to write.

import { FlashList } from '@shopify/flash-list';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { ActivityIndicator, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

import { connection } from '@/floon/connections';
import { useAgent, useConversation } from '@/floon/hooks';
import { AGENT_NAMES } from '@/protocol';
import { Composer } from '@/ui/composer';
import { EntryView } from '@/ui/entry-view';
import { QuestionCard } from '@/ui/question-card';
import { StatusDot } from '@/ui/status-dot';
import { makeStyles } from '@/ui/styles';
import { space, STATUS_WORDS, type } from '@/ui/theme';

export default function AgentScreen() {
  const { floon, pane } = useLocalSearchParams<{ floon: string; pane: string }>();
  const agent = useAgent(floon, pane);
  const conversation = useConversation(floon, pane);
  const styles = useStyles();
  const link = connection(floon);
  const question = agent?.activity.question;
  // The screen starts below the header, and the composer keeps clear of
  // the bottom inset, which the keyboard covers: it rises that much less.
  const header = useHeaderHeight();
  const { bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={header - bottom} style={styles.screen}>
      <Stack.Screen
        options={{
          headerTransparent: false,
          headerTitle: () => (
            <View style={styles.title}>
              <Text style={styles.titleText} numberOfLines={1}>
                {agent?.label ?? 'Agent'}
              </Text>
              {agent ? (
                <View style={styles.subtitle}>
                  <StatusDot status={agent.status} size={6} />
                  <Text style={styles.subtitleText} numberOfLines={1}>
                    {STATUS_WORDS[agent.status]} · {agent.project.name} · {AGENT_NAMES[agent.activity.kind]}
                  </Text>
                </View>
              ) : null}
            </View>
          ),
        }}
      />
      {conversation === undefined ? (
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      ) : conversation === null ? (
        <View style={styles.center}>
          <Text style={styles.empty}>No conversation to show yet</Text>
        </View>
      ) : (
        <FlashList
          data={conversation.entries}
          keyExtractor={(entry) => entry.id}
          getItemType={(entry) => entry.type}
          renderItem={({ item }) => <EntryView entry={item} />}
          ItemSeparatorComponent={Gap}
          contentContainerStyle={styles.entries}
          maintainVisibleContentPosition={{ startRenderingFromBottom: true, autoscrollToBottomThreshold: 0.2 }}
          keyboardDismissMode="interactive"
          ListHeaderComponent={conversation.earlier ? <Text style={styles.empty}>Earlier entries are on the computer</Text> : null}
        />
      )}
      {question ? (
        <View style={styles.question}>
          <QuestionCard question={question} onAnswer={(option) => link?.answer(pane, question.id, option)} />
        </View>
      ) : null}
      <Composer
        working={agent?.status === 'working'}
        onSend={(text) => link?.prompt(pane, text)}
        onStop={() => link?.interrupt(pane)}
      />
    </KeyboardAvoidingView>
  );
}

function Gap() {
  return <View style={{ height: space.m }} />;
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { ...type.footnote, color: theme.secondary, textAlign: 'center', paddingBottom: space.m },
  entries: { paddingHorizontal: space.l, paddingVertical: space.l },
  question: { paddingHorizontal: space.m, paddingBottom: space.s },
  title: { alignItems: 'center', maxWidth: 260 },
  titleText: { ...type.title, color: theme.text },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 1 },
  subtitleText: { ...type.caption, color: theme.secondary },
}));
