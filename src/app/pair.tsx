// Pairing with a floon: scan the code floon shows (or paste its link),
// compare the code both show, and allow the phone in floon. Joining a
// session someone shares goes the same way, with the user's name asked
// once, and opens the session once let in.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { type Invite, pair, type Pairing, readInvite } from '@/floon/actions';
import { keepPersonName, LONGEST_PERSON_NAME, personName } from '@/phone/person';
import { success } from '@/ui/kit/haptics';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { space } from '@/ui/kit/theme';
import { Compare, Name, Outcome, Scan, Waiting } from '@/ui/pairing/stages';

type Stage = { stage: 'scan'; problem?: string } | { stage: 'name'; invite: Invite } | Pairing;

export default function Pair() {
  const styles = useStyles();
  const { join: joining } = useLocalSearchParams<{ join?: string }>();
  const [stage, setStage] = useState<Stage>({ stage: 'scan' });
  // What the link read is for: the screen says so from then on.
  const [join, setJoin] = useState(!!joining);
  const cancel = useRef<(() => void) | null>(null);
  const gone = useRef(false);
  // Leaving the screen ends a pairing still going on.
  useEffect(
    () => () => {
      gone.current = true;
      cancel.current?.();
    },
    [],
  );

  const go = useCallback((invite: Invite, name?: string) => {
    cancel.current?.();
    cancel.current = pair(
      invite,
      (pairing) => {
        if (pairing.stage === 'paired') success();
        if (pairing.stage === 'paired' || pairing.stage === 'failed') cancel.current = null;
        // Joined: straight to the session.
        if (pairing.stage === 'paired' && pairing.pane) {
          router.back();
          router.navigate({
            pathname: '/agent/[machine]/[pane]',
            params: { machine: pairing.floon.key, pane: pairing.pane },
          });
          return;
        }
        setStage(pairing);
      },
      name,
    );
  }, []);

  const start = useCallback(
    (text: string) => {
      const invite = readInvite(text);
      if (!invite) {
        setStage({ stage: 'scan', problem: "That's not a link from floon." });
        return;
      }
      setJoin(invite.purpose === 'join');
      if (invite.purpose !== 'join') return go(invite);
      // The name kept, read as the join starts: a code scanned at once is
      // not asked for it again. Unreadable, it is asked.
      void personName()
        .catch(() => undefined)
        .then((name) => {
          if (gone.current) return;
          if (name) go(invite, name);
          else setStage({ stage: 'name', invite });
        });
    },
    [go],
  );

  return (
    // The pairing link's field stays above the keyboard.
    <KeyboardAwareScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      bottomOffset={space.l}
    >
      <Stack.Screen options={{ title: join ? 'Join a session' : 'Add machine' }} />
      {stage.stage === 'scan' ? <Scan onCode={start} problem={stage.problem} join={join} /> : null}
      {stage.stage === 'name' ? (
        <Name
          longest={LONGEST_PERSON_NAME}
          onName={(name) => {
            // Not kept, it is asked again next time; the join goes on.
            attempt('Your name was not kept', () => keepPersonName(name));
            go(stage.invite, name);
          }}
        />
      ) : null}
      {stage.stage === 'connecting' ? <Waiting text={join ? 'Reaching their machine…' : 'Reaching floon…'} /> : null}
      {stage.stage === 'compare' ? <Compare code={stage.code} name={stage.name} join={join} /> : null}
      {stage.stage === 'paired' ? (
        <Outcome
          paired
          title={join ? `Joined ${stage.floon.name}` : `Paired with ${stage.floon.name}`}
          text={join ? 'The session shows under “Shared with me”.' : 'Its agents now show in the side panel.'}
          action="Done"
          onAction={() => router.back()}
        />
      ) : null}
      {stage.stage === 'failed' ? (
        <Outcome
          paired={false}
          title={join ? 'Not joined' : 'Not paired'}
          text={stage.reason}
          action="Try again"
          onAction={() => setStage({ stage: 'scan' })}
        />
      ) : null}
    </KeyboardAwareScrollView>
  );
}

const useStyles = makeStyles(() => ({ content: { padding: space.l, paddingBottom: space.xxl * 2, gap: space.xl } }));
