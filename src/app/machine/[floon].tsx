// One machine the app is paired with: its name in the app, how it is
// connected, what is on it, and, last, removing it.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput } from 'react-native';

import { forget, rename } from '@/floon/connections';
import { useFloonList } from '@/floon/hooks';
import { type SavedFloon, savedFloons } from '@/floon/saved';
import { projectsOf } from '@/floon/sessions';
import { Group, LinkState, ListRow } from '@/ui/settings-list';
import { makeStyles } from '@/ui/styles';
import { space, type, useTheme } from '@/ui/theme';

export default function Machine() {
  const { floon: id } = useLocalSearchParams<{ floon: string }>();
  const styles = useStyles();
  const theme = useTheme();
  const floon = useFloonList().find((each) => each.id === id);
  const [saved, setSaved] = useState<SavedFloon>();
  const [editing, setEditing] = useState(false);
  // The name typed: Android ends editing with no text when none was typed.
  const [typed, setTyped] = useState('');
  // Read again when renamed.
  const name = floon?.name;
  useEffect(() => {
    void savedFloons().then((list) => setSaved(list.find((each) => each.key === id)));
  }, [id, name]);
  const projects = useMemo(() => (floon ? projectsOf(floon.state).map((each) => each.name) : []), [floon]);

  if (!floon) return <Stack.Screen options={{ title: '' }} />;
  const { overview } = floon.state;
  const waiting = overview?.waiting.length ?? 0;
  const working = overview?.working.length ?? 0;
  const agents = [working ? `${working} working` : '', waiting ? `${waiting} waiting` : ''].filter(Boolean);

  const edit = () => {
    setTyped(floon.name);
    setEditing(true);
  };
  const done = () => {
    setEditing(false);
    if (typed.trim() !== floon.name) void rename(floon.id, typed);
  };
  const remove = () =>
    Alert.alert(
      `Remove ${floon.name}?`,
      "This phone stops connecting to it. To pair again, you'd scan its code again. Remove this phone in floon's Phone dialog too.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            router.back();
            void forget(floon.id);
          },
        },
      ],
    );

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Stack.Screen options={{ title: floon.name }} />
      <Group>
        {editing ? (
          <ListRow
            label="Name"
            value={
              <TextInput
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
            value={floon.name}
            onPress={edit}
            detail={saved?.label ? `floon calls it ${saved.name}` : undefined}
          />
        )}
        <ListRow label="Status" value={<LinkState link={floon.state.link} />} />
        {saved ? <ListRow label="Connected via" value={relayHost(saved.relay)} /> : null}
        {saved ? <ListRow label="Paired" value={new Date(saved.paired).toLocaleDateString()} last={!projects.length && !agents.length} /> : null}
        {agents.length ? <ListRow label="Agents" value={agents.join(' · ')} last={!projects.length} /> : null}
        {projects.length ? <ListRow label="Projects" detail={projects.join(', ')} last /> : null}
      </Group>
      {editing ? null : (
        <Text style={styles.hint}>
          Tap the name to rename it in the app.
        </Text>
      )}

      <Group>
        <ListRow label="Remove this machine" tint="danger" onPress={remove} last />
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
  hint: { ...type.footnote, color: theme.secondary, paddingHorizontal: space.l, marginTop: -space.xs, marginBottom: space.l },
}));
