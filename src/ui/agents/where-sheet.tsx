// Where to start an agent: the machines side by side, and the chosen one's
// projects, searchable when there are many.

import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { Machine } from '@/floon/hooks';
import type { Project, ProjectId } from '@/protocol';
import { ChoiceRow } from '@/ui/kit/choice-row';
import { ProjectBar } from '@/ui/kit/project-bar';
import { SectionHeading } from '@/ui/kit/section-heading';
import { Sheet } from '@/ui/kit/sheet';
import { makeStyles } from '@/ui/kit/styles';
import { PRESSED_OPACITY, radius, space, type, useTheme } from '@/ui/kit/theme';
import { busyWords, LINK_WORDS } from '@/ui/words';

/** From this many projects on, the sheet searches them. */
const MANY_PROJECTS = 7;

interface Props {
  open: boolean;
  machines: Machine[];
  machine: string;
  projects: Project[];
  project?: ProjectId;
  onChooseMachine(id: string): void;
  onChooseProject(id: ProjectId): void;
  onClose(): void;
}

export function WhereSheet(props: Props) {
  const styles = useStyles();
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = needle ? props.projects.filter((each) => each.name.toLowerCase().includes(needle)) : props.projects;
  const close = () => {
    setQuery('');
    props.onClose();
  };
  return (
    <Sheet open={props.open} onClose={close}>
      {props.machines.length > 1 ? (
        <>
          <SectionHeading style={styles.heading}>Machine</SectionHeading>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.machines}>
            {props.machines.map((machine) => (
              <MachineCard
                key={machine.id}
                machine={machine}
                chosen={machine.id === props.machine}
                onChoose={() => {
                  setQuery('');
                  props.onChooseMachine(machine.id);
                }}
              />
            ))}
          </ScrollView>
        </>
      ) : null}
      <SectionHeading style={styles.heading}>Project</SectionHeading>
      {props.projects.length >= MANY_PROJECTS ? (
        <TextInput
          // In landscape, Android would edit in a box over the whole screen.
          disableFullscreenUI
          style={styles.search}
          value={query}
          onChangeText={setQuery}
          placeholder={`Search ${props.projects.length} projects`}
          placeholderTextColor={theme.secondary}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          accessibilityLabel="Search projects"
        />
      ) : null}
      {props.projects.length === 0 ? <Text style={styles.empty}>No projects here yet.</Text> : null}
      {props.projects.length > 0 && shown.length === 0 ? (
        <Text style={styles.empty}>No project is called that.</Text>
      ) : null}
      <View>
        {shown.map((each) => (
          <ChoiceRow
            key={each.id}
            label={each.name}
            chosen={each.id === props.project}
            leading={<ProjectBar color={theme.project[each.color]} />}
            onChoose={() => {
              setQuery('');
              props.onChooseProject(each.id);
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}

/** A machine, with what is on it: enough to tell apart two that share a name. */
function MachineCard({ machine, chosen, onChoose }: { machine: Machine; chosen: boolean; onChoose(): void }) {
  const styles = useStyles();
  const connected = machine.link === 'open';
  const projects = useMemo(() => machine.projects.map((each) => each.name), [machine.projects]);
  const busy = busyWords(machine);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: chosen, disabled: !connected }}
      disabled={!connected}
      onPress={onChoose}
      style={({ pressed }) => [styles.card, chosen ? styles.cardChosen : null, pressed ? styles.pressed : null]}
    >
      <Text style={[styles.cardName, connected ? null : styles.off]} numberOfLines={1}>
        {machine.name}
      </Text>
      <Text style={styles.detail} numberOfLines={1}>
        {connected ? projects.join(', ') || 'No projects' : LINK_WORDS[machine.link]}
      </Text>
      {connected && busy ? (
        <Text style={styles.busy} numberOfLines={1}>
          {busy}
        </Text>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  heading: { paddingTop: space.s },
  pressed: { opacity: PRESSED_OPACITY },
  machines: { gap: space.s },
  card: {
    width: 168,
    padding: space.m,
    gap: 2,
    borderRadius: radius.m,
    backgroundColor: theme.raised,
    borderWidth: 2,
    borderColor: theme.raised,
  },
  cardChosen: { borderColor: theme.primary },
  cardName: { ...type.body, fontWeight: '600', color: theme.text },
  off: { color: theme.secondary },
  detail: { ...type.footnote, color: theme.secondary },
  busy: { ...type.caption, color: theme.working },
  search: {
    ...type.body,
    color: theme.text,
    backgroundColor: theme.raised,
    borderRadius: radius.m,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
  },
  empty: { ...type.callout, color: theme.secondary, paddingVertical: space.l, textAlign: 'center' },
}));
