// Settings: the machines the app is paired with, each opening to its own
// screen; how the app looks; and this phone.

import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { type Appearance, chooseAppearance, useAppearance } from '@/floon/appearance';
import { useFloonList } from '@/floon/hooks';
import { AppearanceIcon, CheckIcon, LockIcon, MachineIcon, PhoneIcon, PlusIcon } from '@/ui/icons';
import { Group, LinkState, ListRow } from '@/ui/settings-list';
import { Sheet } from '@/ui/sheet';
import { makeStyles } from '@/ui/styles';
import { radius, space, type, useTheme } from '@/ui/theme';

const APPEARANCES: { appearance: Appearance; label: string }[] = [
  { appearance: 'system', label: 'System' },
  { appearance: 'light', label: 'Light' },
  { appearance: 'dark', label: 'Dark' },
];

export default function Settings() {
  const styles = useStyles();
  const theme = useTheme();
  const floons = useFloonList();
  const appearance = useAppearance();
  const [choosing, setChoosing] = useState(false);

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Group heading="Machines">
        {floons.map((floon) => (
          <ListRow
            key={floon.id}
            icon={<MachineIcon color={theme.secondary} />}
            label={floon.name}
            value={<LinkState link={floon.state.link} />}
            opens
            onPress={() => router.push({ pathname: '/machine/[floon]', params: { floon: floon.id } })}
          />
        ))}
        <ListRow
          icon={<PlusIcon color={theme.primaryInk} size={20} />}
          label="Add machine"
          tint="primary"
          onPress={() => router.push('/pair')}
          last
        />
      </Group>

      <Group heading="App">
        <ListRow
          icon={<AppearanceIcon color={theme.secondary} />}
          label="Appearance"
          value={APPEARANCES.find((each) => each.appearance === appearance)?.label}
          opens
          onPress={() => setChoosing(true)}
        />
        <ListRow
          icon={<PhoneIcon color={theme.secondary} />}
          label="This phone"
          opens
          onPress={() => router.push('/phone')}
          last
        />
      </Group>

      <View style={styles.footer}>
        <View style={styles.secure}>
          <LockIcon color={theme.secondary} />
          <Text style={styles.footerText}>End-to-end encrypted</Text>
        </View>
        <Text style={styles.footerText}>floon {Constants.expoConfig?.version ?? ''}</Text>
      </View>

      <Sheet open={choosing} title="Appearance" onClose={() => setChoosing(false)}>
        <View>
          {APPEARANCES.map((each) => (
            <Pressable
              key={each.appearance}
              accessibilityRole="radio"
              accessibilityState={{ selected: each.appearance === appearance }}
              onPress={() => {
                chooseAppearance(each.appearance);
                setChoosing(false);
              }}
              style={({ pressed }) => [styles.option, pressed ? styles.pressed : null]}
            >
              <Text style={styles.optionText}>{each.label}</Text>
              {each.appearance === appearance ? <CheckIcon color={theme.primaryInk} /> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>
    </ScrollView>
  );
}

const useStyles = makeStyles((theme) => ({
  content: { padding: space.l, paddingBottom: space.xxl * 2, gap: space.xl },
  footer: { alignItems: 'center', gap: space.xs, paddingTop: space.s },
  secure: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  footerText: { ...type.footnote, color: theme.secondary },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: space.s,
    borderRadius: radius.m,
  },
  pressed: { backgroundColor: theme.raised },
  optionText: { ...type.body, color: theme.text, flex: 1 },
}));
