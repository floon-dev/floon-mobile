// Starting an agent from the phone, as apps start things now: where, in
// one line that opens a picker; which agent, in one row; and one button that
// says what it starts. What was chosen last time is chosen again, so that
// the usual start is a press of that button. Below, the sessions agents
// saved in the project, to continue one.

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { startAgent } from '@/floon/actions';
import { useMachines, useStartChoices } from '@/floon/hooks';
import { recallLaunches, rememberLaunch } from '@/phone/launches';
import { AGENT_NAMES, type AgentKind, type Launch, type ProjectId } from '@/protocol';
import { AgentChoice } from '@/ui/agents/agent-choice';
import { SessionRow } from '@/ui/agents/session-row';
import { WhereSheet } from '@/ui/agents/where-sheet';
import { Button } from '@/ui/kit/button';
import { ChevronDownIcon, MachineIcon } from '@/ui/kit/icons';
import { Group, ListRow } from '@/ui/kit/list';
import { ProjectBar } from '@/ui/kit/project-bar';
import { makeStyles } from '@/ui/kit/styles';
import { PRESSED_OPACITY, radius, space, type, useTheme } from '@/ui/kit/theme';

/** Sessions shown to continue, before "more". */
const FEW_SESSIONS = 5;

export default function NewAgent() {
  // `pick`: no machine was asked for, so the one last started on is chosen.
  const params = useLocalSearchParams<{ machine: string; pick?: string }>();
  const machines = useMachines();
  const [remembered] = useState(recallLaunches);
  const [machine, setMachine] = useState(() => {
    const last = machines.find((each) => each.id === remembered.machine);
    return params.pick && last?.link === 'open' ? last.id : params.machine;
  });
  const styles = useStyles();
  const theme = useTheme();
  const [chosenProject, setProject] = useState<ProjectId | undefined>();
  const [chosenAgent, setAgent] = useState<AgentKind | undefined>();
  const { name, connected, overview, projects, project, installed, agent, recent } = useStartChoices(
    machine,
    { project: remembered.projects[machine], agents: remembered.agents, agent: remembered.agent },
    chosenProject,
    chosenAgent,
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
    startAgent(machine, project.id, launch).then(
      (pane) => {
        rememberLaunch(machine, project.id, kind);
        // Closes over the agent open, which the new one takes the place of.
        router.dismiss();
        router.navigate({ pathname: '/agent/[machine]/[pane]', params: { machine, pane, starting: '1' } });
      },
      (error: Error) => {
        setStarting(null);
        setProblem(error.message);
      },
    );
  };

  const chooseMachine = (id: string) => {
    setMachine(id);
    setProject(undefined);
    setMoreSessions(false);
    setProblem(null);
  };

  // A choice only where there is one: more machines, or more projects.
  const choosable = machines.length > 1 || projects.length > 1;
  const foldedSessions = !moreSessions && recent.length > FEW_SESSIONS;
  const shownSessions = foldedSessions ? recent.slice(0, FEW_SESSIONS) : recent;

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <Pressable
          disabled={!choosable || !!starting}
          onPress={() => setPicking(true)}
          accessibilityRole="button"
          accessibilityLabel={`Start on ${name ?? 'This machine'}${project ? `, in ${project.name}` : ''}`}
          accessibilityHint={choosable ? 'Chooses another machine or project' : undefined}
          style={({ pressed }) => [styles.where, pressed ? styles.pressed : null]}
        >
          <MachineIcon color={theme.secondary} />
          <Text style={styles.machine} numberOfLines={1}>
            {name ?? 'This machine'}
          </Text>
          {project ? (
            <>
              <Text style={styles.chevron}>›</Text>
              <ProjectBar color={theme.project[project.color]} />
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
              ? `${name ?? 'This machine'} is not connected.`
              : `${name} has no projects yet. Open a folder in floon first.`}
          </Text>
        ) : installed.length === 0 ? (
          <Text style={styles.empty}>No agents are installed on {name}.</Text>
        ) : (
          <>
            <AgentChoice installed={installed} agent={agent} disabled={!!starting} onChoose={setAgent} />
            {problem ? <Text style={styles.problem}>{problem}</Text> : null}
            {agent ? (
              <Button
                kind="primary"
                title={starting === agent ? 'Starting…' : `Start ${AGENT_NAMES[agent]}`}
                loading={starting === agent}
                disabled={!!starting}
                onPress={() => start(agent, { type: 'agent', agent }, agent)}
              />
            ) : null}
          </>
        )}

        {connected && recent.length > 0 ? (
          <View style={styles.continue}>
            <Group heading="Continue">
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
                <ListRow
                  label={`${recent.length - FEW_SESSIONS} more`}
                  tint="primary"
                  onPress={() => setMoreSessions(true)}
                  last
                />
              ) : null}
            </Group>
          </View>
        ) : null}
      </ScrollView>

      <WhereSheet
        open={picking}
        machines={machines}
        machine={machine}
        projects={projects}
        project={project?.id}
        onChooseMachine={chooseMachine}
        onChooseProject={(id) => {
          setProject(id);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

const useStyles = makeStyles((theme) => ({
  content: { padding: space.l, paddingBottom: space.xxl * 2, gap: space.m },
  pressed: { opacity: PRESSED_OPACITY },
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
  project: { ...type.body, color: theme.text, flex: 1 },
  empty: { ...type.callout, color: theme.secondary, paddingVertical: space.l, textAlign: 'center' },
  problem: { ...type.callout, color: theme.danger, paddingHorizontal: space.xs },
  // Apart from the start above it: another way in.
  continue: { paddingTop: space.l },
}));
