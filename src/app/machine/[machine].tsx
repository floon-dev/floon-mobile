// One machine the app is paired with: its name in the app, how it is
// connected, what is on it, and, last, removing it. Or someone else's,
// whose sessions the user joined: leaving them all.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput } from 'react-native';

import { leaveMachine, removeMachine, renameMachine } from '@/floon/actions';
import { useMachine, usePairing } from '@/floon/hooks';
import { LinkState } from '@/ui/agents/link-state';
import { Group, ListRow } from '@/ui/kit/list';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { space, type, useTheme } from '@/ui/kit/theme';
import { busyWords } from '@/ui/words';

export default function Machine() {
  const { machine: id } = useLocalSearchParams<{ machine: string }>();
  const styles = useStyles();
  const theme = useTheme();
  const machine = useMachine(id);
  const saved = usePairing(id);
  const [editing, setEditing] = useState(false);
  // The name typed: Android ends editing with no text when none was typed.
  const [typed, setTyped] = useState('');
  const projects = useMemo(() => machine?.projects.map((each) => each.name) ?? [], [machine?.projects]);

  if (!machine) return <Stack.Screen options={{ title: '' }} />;
  const busy = busyWords(machine);

  const edit = () => {
    setTyped(machine.name);
    setEditing(true);
  };
  const done = () => {
    setEditing(false);
    if (typed.trim() !== machine.name) void renameMachine(machine.id, typed);
  };
  const leave = () =>
    Alert.alert(
      `Leave ${machine.name}?`,
      'You leave every session shared from it. To join again, you need a new link.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () => {
            router.back();
            attempt(`Not every session on ${machine.name} was left`, () => leaveMachine(machine.id));
          },
        },
      ],
    );
  const remove = () =>
    Alert.alert(
      `Remove ${machine.name}?`,
      "This phone stops connecting to it. To pair again, you'd scan its code again. Remove this phone in floon's Phone dialog too.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            router.back();
            void removeMachine(machine.id);
          },
        },
      ],
    );

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen options={{ title: machine.name }} />
      <Group>
        {editing ? (
          <ListRow
            label="Name"
            value={
              <TextInput
                // In landscape, Android would edit in a box over the whole screen.
                disableFullscreenUI
                style={styles.input}
                value={typed}
                onChangeText={setTyped}
                placeholder={saved?.name}
                placeholderTextColor={theme.secondary}
                autoFocus
                selectTextOnFocus
                returnKeyType="done"
                onEndEditing={done}
                accessibilityLabel="Name in the app"
              />
            }
          />
        ) : (
          <ListRow
            label="Name"
            value={machine.name}
            onPress={edit}
            detail={saved?.label ? `floon calls it ${saved.name}` : undefined}
          />
        )}
        <ListRow label="Status" value={<LinkState link={machine.link} />} />
        {saved ? <ListRow label="Connected via" value={relayHost(saved.relay)} /> : null}
        {saved ? (
          <ListRow
            label={machine.guest ? 'Joined' : 'Paired'}
            value={new Date(saved.paired).toLocaleDateString()}
            last={!projects.length && !busy}
          />
        ) : null}
        {busy ? <ListRow label="Agents" value={busy} last={!projects.length} /> : null}
        {projects.length ? <ListRow label="Projects" detail={projects.join(', ')} last /> : null}
      </Group>
      {editing ? null : <Text style={styles.hint}>Tap the name to rename it in the app.</Text>}

      <Group>
        {machine.guest ? (
          <ListRow label="Leave all sessions" tint="danger" onPress={leave} last />
        ) : (
          <ListRow label="Remove this machine" tint="danger" onPress={remove} last />
        )}
      </Group>
    </ScrollView>
  );
}

function relayHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

const useStyles = makeStyles((theme) => ({
  content: { padding: space.l, paddingBottom: space.xxl * 2, gap: space.m },
  input: {
    ...type.callout,
    color: theme.text,
    flex: 1,
    textAlign: 'right',
    padding: 0,
    borderBottomWidth: 1,
    borderBottomColor: theme.primary,
  },
  hint: {
    ...type.footnote,
    color: theme.secondary,
    paddingHorizontal: space.l,
    marginTop: -space.xs,
    marginBottom: space.l,
  },
}));
