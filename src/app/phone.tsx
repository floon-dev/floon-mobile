// This phone, as floons know it: the name it pairs with, and its key in
// full, to compare with the one floon's Phone dialog shows.

import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';

import { deviceHello, devicePublicKey } from '@/phone/device';
import { count, useCounting } from '@/phone/stats';
import { useCopy } from '@/ui/kit/copy';
import { CheckIcon, CopyIcon } from '@/ui/kit/icons';
import { Group, ListRow } from '@/ui/kit/list';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type, useTheme } from '@/ui/kit/theme';

export default function Phone() {
  const styles = useStyles();
  const theme = useTheme();
  const [key, setKey] = useState('');
  const [copied, copy] = useCopy();
  const counting = useCounting();
  useEffect(() => {
    void devicePublicKey().then(setKey);
  }, []);
  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Group>
        <ListRow label="Name" value={deviceHello().name} />
        <ListRow label="App" value={`floon ${Constants.expoConfig?.version ?? ''}`} last />
      </Group>

      <View style={styles.keyGroup}>
        <Group heading="Public key">
          <View style={styles.key}>
            <Text style={styles.keyText} selectable>
              {key}
            </Text>
            <Pressable
              onPress={() => void copy(key)}
              accessibilityRole="button"
              accessibilityLabel={copied ? 'Copied' : 'Copy the key'}
              hitSlop={8}
              style={({ pressed }) => [styles.copy, pressed ? styles.pressed : null]}
            >
              {copied ? <CheckIcon color={theme.done} size={18} /> : <CopyIcon color={theme.secondary} />}
            </Pressable>
          </View>
        </Group>
        <Text style={styles.note}>The private key never leaves this phone.</Text>
      </View>

      {counting === undefined ? null : (
        <Group>
          <ListRow
            label="Count installs and opens"
            detail="Anonymously. floon.dev/privacy"
            value={
              <Switch
                accessibilityLabel="Count installs and opens"
                value={counting}
                onValueChange={count}
                trackColor={{ true: theme.primary, false: theme.separator }}
                thumbColor={theme.surface}
              />
            }
            last
          />
        </Group>
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles((theme) => ({
  content: { padding: space.l, paddingBottom: space.xxl * 2, gap: space.xl },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.l },
  keyText: { ...type.code, color: theme.text, flex: 1 },
  copy: { padding: space.xs, borderRadius: radius.s },
  pressed: { backgroundColor: theme.raised },
  keyGroup: { gap: space.s },
  note: { ...type.footnote, color: theme.secondary, paddingHorizontal: space.l },
}));
