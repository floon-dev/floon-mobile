// The models the agent written to offers, and the one its session uses:
// asked for each time the composer opens, as they may have been switched
// at the computer meanwhile, and switched from here.

import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { agentModels, setModel } from '@/floon/actions';
import type { AgentAddress } from '@/phone/last-agent';
import { type AgentModels, type ModelChoice, type ModelInUse, Refused } from '@/protocol';
import { attempt, tell } from '@/ui/kit/tell';

/** What the user is told before a switch that has the agent read the whole conversation again. */
const SWITCH_TITLE = 'Switch model?';
const NOT_SWITCHED = 'The model was not switched';

export function useModels({ machine, pane }: AgentAddress, shown: boolean) {
  const [models, setModels] = useState<AgentModels>();
  // Asked again after each switch: floon says what the agent goes on with.
  const [switches, setSwitches] = useState(0);
  useEffect(() => {
    if (!shown) return;
    let live = true;
    // Without them, the composer shows no model: nothing to tell.
    agentModels(machine, pane).then(
      (read) => {
        if (live) setModels(read);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [machine, pane, shown, switches]);

  const current = models?.current;
  const model = current ? models.models.find((each) => each.id === current.model) : undefined;

  /** Switches to `to`, once the user agreed where the agent reads the whole conversation again. */
  const choose = (to: ModelInUse) => {
    const switched = () => {
      // Shown at once, then as floon tells it.
      setModels((known) => (known ? { ...known, current: to } : known));
      setSwitches((count) => count + 1);
    };
    const confirmed = () =>
      attempt(NOT_SWITCHED, () => setModel(machine, pane, to.model, to.effort ?? undefined, true).then(switched));
    setModel(machine, pane, to.model, to.effort ?? undefined, false).then(switched, (error: unknown) => {
      if (error instanceof Refused && error.kind === 'needs_confirmation') {
        Alert.alert(SWITCH_TITLE, error.message, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Switch', onPress: confirmed },
        ]);
      } else {
        tell(NOT_SWITCHED, error);
      }
    });
  };

  /** Goes on with `choice`, at the effort it uses now where the new model takes it. */
  const chooseModel = (choice: ModelChoice) => {
    const effort = current?.effort;
    const kept = effort && choice.efforts?.some((each) => each.id === effort) ? effort : undefined;
    choose({ model: choice.id, effort: kept });
  };

  /** Goes on with the model it uses, at `effort`. */
  const chooseEffort = (effort: string) => {
    if (current) choose({ model: current.model, effort });
  };

  return { models: models?.models ?? [], current, model, chooseModel, chooseEffort };
}

/** What the composer says of the model: its name, and its effort where it takes one. */
export function modelLabel(model: ModelChoice, effort: string | null | undefined): string {
  const named = model.efforts?.find((each) => each.id === effort);
  // The agent's own default says nothing more.
  return named && named.id !== 'default' ? `${model.name} ${named.name}` : model.name;
}
