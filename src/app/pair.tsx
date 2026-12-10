// Pairing with a floon: scan the code floon shows (or paste its link),
// compare the code both show, and allow the phone in floon.

import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { pair, type Pairing, readInvite } from '@/floon/actions';
import { success } from '@/ui/kit/haptics';
import { makeStyles } from '@/ui/kit/styles';
import { space } from '@/ui/kit/theme';
import { Compare, Outcome, Scan, Waiting } from '@/ui/pairing/stages';

type Stage = { stage: 'scan'; problem?: string } | Pairing;

export default function Pair() {
  const styles = useStyles();
  const [stage, setStage] = useState<Stage>({ stage: 'scan' });
  const cancel = useRef<(() => void) | null>(null);
  // Leaving the screen ends a pairing still going on.
  useEffect(() => () => cancel.current?.(), []);

  const start = useCallback((text: string) => {
    const invite = readInvite(text);
    if (!invite) {
      setStage({ stage: 'scan', problem: "That's not a pairing code from floon." });
      return;
    }
    cancel.current?.();
    cancel.current = pair(invite, (pairing) => {
      if (pairing.stage === 'paired') success();
      if (pairing.stage === 'paired' || pairing.stage === 'failed') cancel.current = null;
      setStage(pairing);
    });
  }, []);

  return (
    // The pairing link's field stays above the keyboard.
    <KeyboardAwareScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      bottomOffset={space.l}
    >
      {stage.stage === 'scan' ? <Scan onCode={start} problem={stage.problem} /> : null}
      {stage.stage === 'connecting' ? <Waiting text="Reaching floon…" /> : null}
      {stage.stage === 'compare' ? <Compare code={stage.code} name={stage.name} /> : null}
      {stage.stage === 'paired' ? (
        <Outcome
          paired
          title={`Paired with ${stage.floon.name}`}
          text="Its agents now show in the side panel."
          action="Done"
          onAction={() => router.back()}
        />
      ) : null}
      {stage.stage === 'failed' ? (
        <Outcome
          paired={false}
          title="Not paired"
          text={stage.reason}
          action="Try again"
          onAction={() => setStage({ stage: 'scan' })}
        />
      ) : null}
    </KeyboardAwareScrollView>
  );
}

const useStyles = makeStyles(() => ({ content: { padding: space.l, paddingBottom: space.xxl * 2, gap: space.xl } }));
