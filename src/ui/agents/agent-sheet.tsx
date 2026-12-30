// What an agent held down in a list opens: how it is doing, the model it
// goes on with, when its session began, how long it worked and the tokens
// it took, and at the bottom closing it, which stops it as closing it at
// the computer does. Its session stays, to continue from New agent.

import { Alert, Text, View } from 'react-native';

import { closeAgent } from '@/floon/actions';
import { type Agent, useAgent } from '@/floon/hooks';
import type { AgentAddress } from '@/phone/last-agent';
import { agentName } from '@/protocol';
import { modelLabel } from '@/ui/conversation/use-models';
import { Group, ListRow } from '@/ui/kit/list';
import { Sheet } from '@/ui/kit/sheet';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { space, type, useTheme } from '@/ui/kit/theme';
import { ago } from '@/ui/time';
import { statusWords } from '@/ui/words';

import { compact, dollars, lasted } from './agent-info';
import { statusColor } from './status-dot';
import { useAgentInfo } from './use-agent-info';

/** Where nothing is known yet, or nothing to say. */
const NONE = '–';

export function AgentSheet({ held, onClose }: { held?: AgentAddress; onClose(): void }) {
  // As it is now, not as it was when held: closed meanwhile, it is gone.
  const agent = useAgent(held?.machine ?? '', held?.pane ?? ('' as AgentAddress['pane']));
  const shown = held !== undefined && agent !== undefined;
  return (
    <Sheet open={shown} title={agent?.label} onClose={onClose}>
      {shown ? <Info key={`${agent.machine}/${agent.pane}`} agent={agent} onClosed={onClose} /> : null}
    </Sheet>
  );
}

function Info({ agent, onClosed }: { agent: Agent; onClosed(): void }) {
  const styles = useStyles();
  const theme = useTheme();
  const name = agentName(agent.activity.kind);
  const { model, work } = useAgentInfo({
    machine: agent.machine,
    pane: agent.pane,
    kind: agent.activity.kind,
    project: agent.project.id,
    session: agent.activity.session,
    status: agent.status,
  });
  const close = () => {
    onClosed();
    const closed = () => attempt(`${name} was not closed`, () => closeAgent(agent.machine, agent.pane));
    // Idle, it loses nothing; at work or waiting for the user, it would stop.
    if (agent.activity.state === 'idle') return closed();
    Alert.alert(`Close ${name}?`, 'It stops what it is doing. You can continue its session later from New agent.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Close', style: 'destructive', onPress: closed },
    ]);
  };
  const started = work?.started;
  return (
    <>
      <View style={styles.status}>
        <View style={[styles.dot, { backgroundColor: statusColor(theme, agent.status) }]} />
        <Text style={styles.statusText} numberOfLines={1}>
          {/* Its kind only where the title does not say it already. */}
          {[statusWords(agent.status, agent.answers), agent.project.name, agent.label === name ? '' : name]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      <Group raised>
        <ListRow label="Model" value={model ? modelLabel(model.choice, model.effort) : NONE} last={work === null} />
        {work === null ? null : (
          <>
            <ListRow
              label="Started"
              value={started === undefined ? NONE : `${clock(started)} · ${ago(started / 1000)}`}
            />
            <ListRow label="Time worked" value={work ? `${lasted(work.worked)} · ${turnWords(work.turns)}` : NONE} />
            <ListRow
              label="Tokens"
              value={work ? compact(work.input + work.cached + work.output) : NONE}
              last={!work?.priced}
            />
            {work?.priced ? <ListRow label="API cost" value={dollars(work.cost)} last /> : null}
          </>
        )}
      </Group>
      {work === null ? <Text style={styles.note}>Its session starts with the first prompt.</Text> : null}
      {work?.priced && !work.complete ? <Text style={styles.note}>Some models have no price.</Text> : null}
      <View style={styles.end}>
        <Group raised>
          <ListRow label="Close agent" tint="danger" onPress={close} last />
        </Group>
      </View>
    </>
  );
}

/** The time of day `ms` was, and the day where it was not today. */
function clock(ms: number): string {
  const at = new Date(ms);
  const time = at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (at.toDateString() === new Date().toDateString()) return time;
  return `${at.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}

function turnWords(turns: number): string {
  return turns === 1 ? '1 prompt' : `${turns} prompts`;
}

const useStyles = makeStyles((theme) => ({
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s, marginBottom: space.s },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { ...type.footnote, color: theme.secondary, flexShrink: 1 },
  note: { ...type.callout, color: theme.secondary, textAlign: 'center', paddingVertical: space.m },
  end: { marginTop: space.m },
}));
