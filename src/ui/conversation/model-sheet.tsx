// What the composer's model opens: its effort, which opens the efforts that
// model takes, and every model the agent offers, the one its session uses
// checked. The effort comes first, as the models may be many. Where its
// machine groups them in families, each family is a group of its own under
// its name, as settings show theirs.

import { useState } from 'react';

import type { ModelChoice, ModelInUse } from '@/protocol';
import { CheckIcon } from '@/ui/kit/icons';
import { Group, ListRow } from '@/ui/kit/list';
import { Sheet } from '@/ui/kit/sheet';
import { useTheme } from '@/ui/kit/theme';

interface Props {
  open: boolean;
  models: ModelChoice[];
  current?: ModelInUse | null;
  onModel(model: ModelChoice): void;
  onEffort(effort: string): void;
  onClose(): void;
}

export function ModelSheet({ open, models, current, onModel, onEffort, onClose }: Props) {
  const [efforts, setEfforts] = useState(false);
  const model = models.find((each) => each.id === current?.model);
  const effort = model?.efforts?.find((each) => each.id === current?.effort);
  const close = () => {
    setEfforts(false);
    onClose();
  };
  if (efforts && model?.efforts?.length) {
    return (
      <Sheet open={open} title="Effort" onBack={() => setEfforts(false)} onClose={close}>
        <Group raised>
          {model.efforts.map((each, at, all) => (
            <Choice
              key={each.id}
              label={each.name}
              chosen={each.id === current?.effort}
              last={at === all.length - 1}
              onChoose={() => {
                close();
                onEffort(each.id);
              }}
            />
          ))}
        </Group>
      </Sheet>
    );
  }
  return (
    <Sheet open={open} title="Model" onClose={close}>
      {model?.efforts?.length ? (
        <Group raised>
          <ListRow label="Effort" value={effort?.name} onPress={() => setEfforts(true)} opens last />
        </Group>
      ) : null}
      {families(models).map((family) => (
        <Group key={family.models[0].id} heading={family.name} raised>
          {family.models.map((each, at, all) => (
            <Choice
              key={each.id}
              label={each.name}
              chosen={each.id === current?.model}
              last={at === all.length - 1}
              onChoose={() => {
                close();
                onModel(each);
              }}
            />
          ))}
        </Group>
      ))}
    </Sheet>
  );
}

interface ChoiceProps {
  label: string;
  chosen: boolean;
  last: boolean;
  onChoose(): void;
}

/** A row of a group to choose: the chosen one in the check's color. */
function Choice({ label, chosen, last, onChoose }: ChoiceProps) {
  const theme = useTheme();
  return (
    <ListRow
      label={label}
      tint={chosen ? 'primary' : undefined}
      value={chosen ? <CheckIcon color={theme.primaryInk} /> : undefined}
      onPress={onChoose}
      last={last}
    />
  );
}

interface Family {
  name?: string;
  models: ModelChoice[];
}

/** The models in runs of one family each, as floon sends them: one run, unnamed, where it names none. */
function families(models: ModelChoice[]): Family[] {
  const runs: Family[] = [];
  for (const each of models) {
    const name = each.group ?? undefined;
    const run = runs.at(-1);
    if (run && run.name === name) run.models.push(each);
    else runs.push({ name, models: [each] });
  }
  return runs;
}
