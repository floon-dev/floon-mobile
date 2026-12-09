// A session an agent saved, to continue: its title, the agent and when,
// and at the end whether it is open in a pane already.

import { ActivityIndicator, Text } from 'react-native';

import type { Offered } from '@/floon/hooks';
import { AGENT_NAMES, type Status } from '@/protocol';

import { ListRow } from '@/ui/kit/list';
import { RowStatus } from '@/ui/kit/status-dot';
import { makeStyles } from '@/ui/kit/styles';
import { type } from '@/ui/kit/theme';
import { ago } from '@/ui/time';

interface Props {
  offered: Offered;
  /** How its agent is doing, where it is open in a pane. */
  status?: Status;
  starting: boolean;
  disabled: boolean;
  last: boolean;
  onPress(): void;
}

export function SessionRow({ offered, status, starting, disabled, last, onPress }: Props) {
  const styles = useStyles();
  const { session } = offered;
  const branch = session.branch && !['main', 'master'].includes(session.branch) ? session.branch : null;
  const detail = [AGENT_NAMES[session.agent], ago(session.updated), branch].filter(Boolean).join(' · ');
  const value = starting ? (
    <ActivityIndicator />
  ) : status === 'working' || status === 'needs_input' ? (
    <RowStatus status={status} />
  ) : status ? (
    // Open in a pane already: it goes there.
    <Text style={styles.open}>Open</Text>
  ) : undefined;
  return (
    <ListRow
      label={session.title || 'Untitled session'}
      lines={2}
      detail={detail}
      value={value}
      disabled={disabled}
      onPress={onPress}
      last={last}
    />
  );
}

const useStyles = makeStyles((theme) => ({ open: { ...type.footnote, color: theme.secondary } }));
