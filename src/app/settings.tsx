// Settings: the machines the app is paired with, and those of others who
// share sessions with the user, each opening to its own screen; how the
// app looks; and this phone.

import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { useMachines } from '@/floon/hooks';
import { type Appearance, chooseAppearance, useAppearance } from '@/phone/appearance';
import { LinkState } from '@/ui/agents/link-state';
import { SHARED_WITH_ME } from '@/ui/agents/list-items';
import { Balloon } from '@/ui/kit/balloon';
import { ChoiceRow } from '@/ui/kit/choice-row';
import { AppearanceIcon, LockIcon, MachineIcon, PeopleIcon, PhoneIcon, PlusIcon } from '@/ui/kit/icons';
import { Group, ListRow } from '@/ui/kit/list';
import { Sheet } from '@/ui/kit/sheet';
import { makeStyles } from '@/ui/kit/styles';
import { space, type, useTheme } from '@/ui/kit/theme';

const APPEARANCES: { appearance: Appearance; label: string }[] = [
  { appearance: 'system', label: 'System' },
  { appearance: 'light', label: 'Light' },
  { appearance: 'dark', label: 'Dark' },
];

export default function Settings() {
  const styles = useStyles();
  const theme = useTheme();
  const all = useMachines();
  const machines = all.filter((machine) => !machine.guest);
  const owners = all.filter((machine) => machine.guest);
  const appearance = useAppearance();
  const [choosing, setChoosing] = useState(false);

  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      <Group heading="Machines">
        {machines.map((machine) => (
          <ListRow
            key={machine.id}
            icon={<MachineIcon color={theme.secondary} />}
            label={machine.name}
            value={<LinkState link={machine.link} />}
            opens
            onPress={() => router.push({ pathname: '/machine/[machine]', params: { machine: machine.id } })}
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

      <Group heading={SHARED_WITH_ME}>
        {owners.map((machine) => (
          <ListRow
            key={machine.id}
            icon={<PeopleIcon color={theme.secondary} />}
            label={machine.name}
            value={<LinkState link={machine.link} />}
            opens
            onPress={() => router.push({ pathname: '/machine/[machine]', params: { machine: machine.id } })}
          />
        ))}
        <ListRow
          icon={<PlusIcon color={theme.primaryInk} size={20} />}
          label="Join a session"
          tint="primary"
          onPress={() => router.push({ pathname: '/pair', params: { join: '1' } })}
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
        <View style={styles.balloon}>
          <Balloon size={40} />
        </View>
        <View style={styles.secure}>
          <LockIcon color={theme.secondary} />
          <Text style={styles.footerText}>End-to-end encrypted</Text>
        </View>
        <Text style={styles.footerText}>floon {Constants.expoConfig?.version ?? ''}</Text>
      </View>

      <Sheet open={choosing} title="Appearance" onClose={() => setChoosing(false)}>
        <View>
          {APPEARANCES.map((each) => (
            <ChoiceRow
              key={each.appearance}
              label={each.label}
              chosen={each.appearance === appearance}
              onChoose={() => {
                chooseAppearance(each.appearance);
                setChoosing(false);
              }}
            />
          ))}
        </View>
      </Sheet>
    </ScrollView>
  );
}

const useStyles = makeStyles((theme) => ({
  content: { padding: space.l, paddingBottom: space.xxl * 2, gap: space.xl },
  footer: { alignItems: 'center', gap: space.xs, paddingTop: space.s },
  balloon: { paddingBottom: space.xs },
  secure: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  footerText: { ...type.footnote, color: theme.secondary },
}));
