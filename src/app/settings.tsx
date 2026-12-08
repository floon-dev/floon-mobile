// The floons the app is paired with, to remove one; the demo; and what
// the app is.

import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { DEMO, forget, startDemo } from '@/floon/connections';
import { deviceHello, deviceIdentity } from '@/floon/device';
import { useFloonList } from '@/floon/hooks';
import { type SavedFloon, savedFloons } from '@/floon/saved';
import type { Floon } from '@/floon/store';
import { toBase64 } from '@/link/bytes';
import { Button } from '@/ui/button';
import { makeStyles } from '@/ui/styles';
import { radius, space, type } from '@/ui/theme';

const LINK_WORDS = { open: 'Connected', connecting: 'Connecting…', offline: 'Offline' } as const;

export default function Settings() {
  const styles = useStyles();
  const floons = useFloonList();
  const [saved, setSaved] = useState<Record<string, SavedFloon>>({});
  const [key, setKey] = useState('');
  useEffect(() => {
    void savedFloons().then((list) => setSaved(Object.fromEntries(list.map((floon) => [floon.key, floon]))));
  }, [floons.length]);
  useEffect(() => {
    void deviceIdentity().then((identity) => setKey(toBase64(identity.key)));
  }, []);
  const demo = floons.some((floon) => floon.id === DEMO);

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Text style={styles.heading}>floons</Text>
      <View style={styles.group}>
        {floons.length === 0 ? <Text style={styles.empty}>Not paired with any floon yet.</Text> : null}
        {floons.map((floon, index) => (
          <FloonRow key={floon.id} floon={floon} saved={saved[floon.id]} last={index === floons.length - 1} />
        ))}
      </View>
      <View style={styles.actions}>
        <Button kind="primary" title="Pair with floon" onPress={() => router.push('/pair')} />
        {demo ? null : <Button title="Try the demo" onPress={() => { startDemo(); router.back(); }} />}
      </View>

      <Text style={styles.heading}>This phone</Text>
      <View style={styles.group}>
        <Row label="Name" value={deviceHello().name} />
        <Row label="Key" value={key ? `${key.slice(0, 8)}…${key.slice(-4)}` : ''} mono />
        <Row label="App" value={`floon ${Constants.expoConfig?.version ?? ''}`} last />
      </View>
      <Text style={styles.note}>
        {"What you and floon say to each other is encrypted end to end: the relay passes it on without being able to read it. This phone's key never leaves it, kept in the system's secure storage."}
      </Text>
    </ScrollView>
  );
}

function FloonRow({ floon, saved, last }: { floon: Floon; saved?: SavedFloon; last: boolean }) {
  const styles = useStyles();
  const [confirm, setConfirm] = useState(false);
  const via = saved ? relayHost(saved.relay) : 'In the app, to try it';
  return (
    <View style={[styles.row, last ? null : styles.rowLine]}>
      <View style={styles.rowText}>
        <Text style={styles.name}>{floon.name}</Text>
        <Text style={styles.detail}>
          {LINK_WORDS[floon.state.link]} · {via}
        </Text>
        {confirm && saved ? (
          <Text style={styles.detail}>{"Remove this phone in floon's Phone dialog too."}</Text>
        ) : null}
      </View>
      <Button
        kind="danger"
        title={confirm ? 'Remove' : floon.id === DEMO ? 'Stop' : 'Remove…'}
        onPress={() => (confirm || floon.id === DEMO ? void forget(floon.id) : setConfirm(true))}
      />
    </View>
  );
}

function Row({ label, value, mono, last }: { label: string; value: string; mono?: boolean; last?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.row, last ? null : styles.rowLine]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, mono ? styles.mono : null]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function relayHost(url: string): string {
  try {
    return `through ${new URL(url).host}`;
  } catch {
    return url;
  }
}

const useStyles = makeStyles((theme) => ({
  content: { padding: space.l, paddingBottom: space.xxl * 2, gap: space.s },
  heading: { ...type.heading, color: theme.text, paddingHorizontal: space.xs, paddingTop: space.l },
  group: { backgroundColor: theme.surface, borderRadius: radius.m, overflow: 'hidden' },
  empty: { ...type.callout, color: theme.secondary, padding: space.l },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.l, minHeight: 52, gap: space.m },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.separator },
  rowText: { flex: 1, paddingVertical: space.m, gap: 2 },
  name: { ...type.title, color: theme.text },
  detail: { ...type.footnote, color: theme.secondary },
  label: { ...type.body, color: theme.text, flex: 1 },
  value: { ...type.callout, color: theme.secondary, paddingRight: space.l, flexShrink: 1 },
  mono: { ...type.code },
  actions: { gap: space.s, paddingTop: space.s },
  note: { ...type.footnote, color: theme.secondary, paddingHorizontal: space.xs, paddingTop: space.s },
}));
