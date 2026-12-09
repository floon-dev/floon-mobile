// Starting an agent from the phone, as apps start things now: where, in
// one line that opens a picker; which agent, in one row; and one button that
// says what it starts. What was chosen last time is chosen again, so that
// the usual start is a press of that button. Below, the sessions agents
// saved in the project, to continue one.

import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { useFloonList } from '@/floon/hooks';
import { launchIn } from '@/floon/launch';
import { recallLaunches, rememberLaunch } from '@/floon/launches';
import { byRecent, byUse, type Offered, projectsOf, recentSessions } from '@/floon/sessions';
import { type Floon, useFloons } from '@/floon/store';
import { AGENT_NAMES, type AgentKind, type Launch, type Project, type ProjectId, type Status } from '@/protocol';
import { CheckIcon, ChevronDownIcon, MachineIcon } from '@/ui/icons';
import { Sheet } from '@/ui/sheet';
import { RowStatus } from '@/ui/status-dot';
import { makeStyles } from '@/ui/styles';
import { radius, space, type, useTheme } from '@/ui/theme';
import { ago } from '@/ui/time';

/** From this many projects on, the picker searches them. */
const MANY_PROJECTS = 7;
/** Sessions shown to continue, before "more". */
const FEW_SESSIONS = 5;

export default function NewAgent() {
  // `pick`: no machine was asked for, so the one last started on is chosen.
  const params = useLocalSearchParams<{ floon: string; pick?: string }>();
  const floons = useFloonList();
  const [remembered] = useState(recallLaunches);
  const [floon, setFloon] = useState(() => {
    const last = floons.find((each) => each.id === remembered.floon);
    return params.pick && last?.state.link === 'open' ? last.id : params.floon;
  });
  const styles = useStyles();
  const theme = useTheme();
  const [name, link, workspace, overview, sessions, activity] = useFloons(
    useShallow(({ floons }) => {
      const it = floons[floon];
      return [it?.name, it?.state.link, it?.state.workspace, it?.state.overview, it?.state.sessions, it?.state.activity] as const;
    }),
  );
  const projects = useMemo(
    () => byRecent(projectsOf({ workspace, overview }), sessions, remembered.projects[floon]),
    [workspace, overview, sessions, remembered, floon],
  );
  const [chosenProject, setProject] = useState<ProjectId | undefined>();
  const project = projects.find((each) => each.id === chosenProject) ?? projects[0];
  const installed = useMemo(() => byUse(sessions?.installed ?? [], remembered.agents), [sessions, remembered]);
  const [chosenAgent, setAgent] = useState<AgentKind | undefined>();
  const agent = [chosenAgent, remembered.agent, installed[0]].find(
    (each): each is AgentKind => !!each && installed.includes(each),
  );
  const recent = useMemo(
    () => (project ? recentSessions({ sessions, activity }, project.id) : []),
    [sessions, activity, project],
  );
  const [moreSessions, setMoreSessions] = useState(false);
  const [picking, setPicking] = useState(false);
  // What is being started: an agent's kind or a session's id, until floon opened it.
  const [starting, setStarting] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const start = (key: string, launch: Launch, kind: AgentKind) => {
    if (!project || starting) return;
    setStarting(key);
    setProblem(null);
    launchIn(floon, project.id, launch).then(
      (pane) => {
        rememberLaunch(floon, project.id, kind);
        // Closes over the agent open, which the new one takes the place of.
        router.dismiss();
        router.navigate({ pathname: '/agent/[floon]/[pane]', params: { floon, pane, starting: '1' } });
      },
      (error: Error) => {
        setStarting(null);
        setProblem(error.message);
      },
    );
  };

  const chooseFloon = (id: string) => {
    setFloon(id);
    setProject(undefined);
    setMoreSessions(false);
    setProblem(null);
  };

  const connected = link === 'open';
  // A choice only where there is one: more machines, or more projects.
  const choosable = floons.length > 1 || projects.length > 1;
  const foldedSessions = !moreSessions && recent.length > FEW_SESSIONS;
  const shownSessions = foldedSessions ? recent.slice(0, FEW_SESSIONS) : recent;

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <Pressable
          disabled={!choosable || !!starting}
          onPress={() => setPicking(true)}
          accessibilityRole="button"
          accessibilityLabel={`Start on ${name ?? 'floon'}${project ? `, in ${project.name}` : ''}`}
          accessibilityHint={choosable ? 'Chooses another machine or project' : undefined}
          style={({ pressed }) => [styles.where, pressed ? styles.pressed : null]}
        >
          <MachineIcon color={theme.secondary} />
          <Text style={styles.machine} numberOfLines={1}>
            {name ?? 'floon'}
          </Text>
          {project ? (
            <>
              <Text style={styles.chevron}>›</Text>
              <View style={[styles.bar, { backgroundColor: theme.project[project.color] }]} />
              <Text style={styles.project} numberOfLines={1}>
                {project.name}
              </Text>
            </>
          ) : (
            <View style={styles.grow} />
          )}
          {choosable ? <ChevronDownIcon color={theme.secondary} /> : null}
        </Pressable>

        {!connected || !project ? (
          <Text style={styles.empty}>
            {!connected
              ? `${name ?? 'floon'} is not connected.`
              : `${name} has no projects yet. Open a folder in floon first.`}
          </Text>
        ) : installed.length === 0 ? (
          <Text style={styles.empty}>No agents are installed on {name}.</Text>
        ) : (
          <>
            <AgentChoice installed={installed} agent={agent} disabled={!!starting} onChoose={setAgent} />
            {problem ? <Text style={styles.problem}>{problem}</Text> : null}
            {agent ? (
              <Pressable
                disabled={!!starting}
                onPress={() => start(agent, { type: 'agent', agent }, agent)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.start, pressed || starting === agent ? styles.startPressed : null]}
              >
                {starting === agent ? <ActivityIndicator color={theme.onPrimary} /> : null}
                <Text style={styles.startText}>
                  {starting === agent ? 'Starting…' : `Start ${AGENT_NAMES[agent]}`}
                </Text>
              </Pressable>
            ) : null}
          </>
        )}

        {connected && recent.length > 0 ? (
          <>
            <Text style={styles.heading}>Continue</Text>
            <View style={styles.group}>
              {shownSessions.map((offered, index) => (
                <SessionRow
                  key={`${offered.session.agent}-${offered.session.id}`}
                  offered={offered}
                  status={offered.pane ? overview?.panes[offered.pane]?.status : undefined}
                  last={index === shownSessions.length - 1 && !foldedSessions}
                  starting={starting === offered.session.id}
                  disabled={!!starting}
                  onPress={() =>
                    start(
                      offered.session.id,
                      { type: 'resume', agent: offered.session.agent, id: offered.session.id },
                      offered.session.agent,
                    )
                  }
                />
              ))}
              {foldedSessions ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setMoreSessions(true)}
                  style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
                >
                  <Text style={styles.more}>{recent.length - FEW_SESSIONS} more</Text>
                </Pressable>
              ) : null}
            </View>
          </>
        ) : null}
      </ScrollView>

      <WhereSheet
        open={picking}
        floons={floons}
        floon={floon}
        projects={projects}
        project={project?.id}
        onFloon={chooseFloon}
        onProject={(id) => {
          setProject(id);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

/** Where to start: the machines side by side, and the chosen one's projects. */
function WhereSheet(props: {
  open: boolean;
  floons: Floon[];
  floon: string;
  projects: Project[];
  project?: ProjectId;
  onFloon(id: string): void;
  onProject(id: ProjectId): void;
  onClose(): void;
}) {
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
      {props.floons.length > 1 ? (
        <>
          <Text style={styles.sheetHeading}>Machine</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.machines}>
            {props.floons.map((floon) => (
              <MachineCard
                key={floon.id}
                floon={floon}
                chosen={floon.id === props.floon}
                onChoose={() => {
                  setQuery('');
                  props.onFloon(floon.id);
                }}
              />
            ))}
          </ScrollView>
        </>
      ) : null}
      <Text style={styles.sheetHeading}>Project</Text>
      {props.projects.length >= MANY_PROJECTS ? (
        <TextInput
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
          <Pressable
            key={each.id}
            onPress={() => {
              setQuery('');
              props.onProject(each.id);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: each.id === props.project }}
            style={({ pressed }) => [styles.option, pressed ? styles.pressed : null]}
          >
            <View style={[styles.bar, { backgroundColor: theme.project[each.color] }]} />
            <Text style={styles.optionText} numberOfLines={1}>
              {each.name}
            </Text>
            {each.id === props.project ? <CheckIcon color={theme.primaryInk} /> : null}
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

/** A machine, with what is on it: enough to tell apart two that share a name. */
function MachineCard({ floon, chosen, onChoose }: { floon: Floon; chosen: boolean; onChoose(): void }) {
  const styles = useStyles();
  const { state } = floon;
  const connected = state.link === 'open';
  const projects = useMemo(() => projectsOf(state).map((each) => each.name), [state]);
  const waiting = state.overview?.waiting.length ?? 0;
  const working = state.overview?.working.length ?? 0;
  const busy = [waiting ? `${waiting} waiting` : '', working ? `${working} working` : ''].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: chosen, disabled: !connected }}
      disabled={!connected}
      onPress={onChoose}
      style={({ pressed }) => [styles.card, chosen ? styles.cardChosen : null, pressed ? styles.pressed : null]}
    >
      <Text style={[styles.cardName, connected ? null : styles.off]} numberOfLines={1}>
        {floon.name}
      </Text>
      <Text style={styles.detail} numberOfLines={1}>
        {connected ? projects.join(', ') || 'No projects' : 'Offline'}
      </Text>
      {connected && busy ? (
        <Text style={styles.busy} numberOfLines={1}>
          {busy}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Up to this many agents share one row, as a segmented control; more scroll. */
const FITTING_AGENTS = 4;

/** Which agent to start: a segmented control, one row. */
function AgentChoice(props: {
  installed: AgentKind[];
  agent?: AgentKind;
  disabled: boolean;
  onChoose(agent: AgentKind): void;
}) {
  const styles = useStyles();
  const fits = props.installed.length <= FITTING_AGENTS;
  const segments = props.installed.map((each) => (
    <Pressable
      key={each}
      accessibilityRole="radio"
      accessibilityState={{ selected: each === props.agent }}
      disabled={props.disabled}
      onPress={() => props.onChoose(each)}
      style={({ pressed }) => [
        styles.segment,
        fits ? styles.segmentFit : null,
        each === props.agent ? styles.segmentChosen : null,
        pressed ? styles.pressed : null,
      ]}
    >
      <Text
        style={[styles.segmentText, each === props.agent ? styles.segmentTextChosen : null]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {AGENT_NAMES[each]}
      </Text>
    </Pressable>
  ));
  return fits ? (
    <View style={styles.segments} accessibilityRole="radiogroup">
      {segments}
    </View>
  ) : (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.segmentsScroll}
      contentContainerStyle={styles.segmentsScrolling}
      accessibilityRole="radiogroup"
    >
      {segments}
    </ScrollView>
  );
}

function SessionRow(props: {
  offered: Offered;
  status?: Status;
  last: boolean;
  starting: boolean;
  disabled: boolean;
  onPress(): void;
}) {
  const styles = useStyles();
  const { session } = props.offered;
  const branch = session.branch && !['main', 'master'].includes(session.branch) ? session.branch : null;
  const details = [AGENT_NAMES[session.agent], ago(session.updated), branch].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [styles.row, props.last ? null : styles.rowLine, pressed ? styles.pressed : null]}
    >
      <View style={styles.text}>
        <Text style={styles.label} numberOfLines={2}>
          {session.title || 'Untitled session'}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {details}
        </Text>
      </View>
      {props.starting ? (
        <ActivityIndicator />
      ) : props.status === 'working' || props.status === 'needs_input' ? (
        <RowStatus status={props.status} />
      ) : props.status ? (
        // Open in a pane already: it goes there.
        <Text style={styles.open}>Open</Text>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  content: { padding: space.l, paddingBottom: space.xxl * 2, gap: space.m },
  pressed: { opacity: 0.7 },
  grow: { flex: 1 },
  where: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    minHeight: 56,
    paddingHorizontal: space.l,
    borderRadius: radius.l,
    backgroundColor: theme.surface,
  },
  machine: { ...type.body, fontWeight: '600', color: theme.text, flexShrink: 2 },
  chevron: { ...type.body, color: theme.secondary },
  bar: { width: 4, height: 20, borderRadius: 2 },
  project: { ...type.body, color: theme.text, flex: 1 },
  segments: { flexDirection: 'row', gap: space.xs, padding: space.xs, borderRadius: radius.l, backgroundColor: theme.surface },
  segmentsScroll: { flexGrow: 0, borderRadius: radius.l, backgroundColor: theme.surface },
  segmentsScrolling: { gap: space.xs, padding: space.xs },
  segment: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.m,
    borderRadius: radius.m,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  // Each as wide as its name, and what is left shared equally: the same room around every name.
  segmentFit: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', paddingHorizontal: space.s + 2 },
  segmentChosen: { backgroundColor: theme.raised, borderColor: theme.primary },
  segmentText: { ...type.callout, fontWeight: '500', color: theme.secondary },
  segmentTextChosen: { color: theme.text },
  start: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
    minHeight: 54,
    borderRadius: radius.l,
    backgroundColor: theme.primary,
  },
  startPressed: { opacity: 0.8 },
  startText: { ...type.body, fontWeight: '600', color: theme.onPrimary },
  heading: { ...type.footnote, fontWeight: '600', color: theme.secondary, paddingHorizontal: space.l, paddingTop: space.l },
  group: { backgroundColor: theme.surface, borderRadius: radius.m, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.l, minHeight: 52, gap: space.m },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.separator },
  text: { flex: 1, paddingVertical: space.m, gap: 2 },
  label: { ...type.body, color: theme.text },
  detail: { ...type.footnote, color: theme.secondary },
  off: { color: theme.secondary },
  open: { ...type.footnote, color: theme.secondary },
  more: { ...type.callout, fontWeight: '500', color: theme.primaryInk },
  empty: { ...type.callout, color: theme.secondary, paddingVertical: space.l, textAlign: 'center' },
  problem: { ...type.callout, color: theme.danger, paddingHorizontal: space.xs },
  sheetHeading: { ...type.footnote, fontWeight: '600', color: theme.secondary, paddingTop: space.s },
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
  busy: { ...type.caption, color: theme.working },
  search: {
    ...type.body,
    color: theme.text,
    backgroundColor: theme.raised,
    borderRadius: radius.m,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
  },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 52, paddingHorizontal: space.s, borderRadius: radius.m },
  optionText: { ...type.body, color: theme.text, flex: 1 },
}));
