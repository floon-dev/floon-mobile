// What the composer's model opens: its effort, which opens the efforts that
// model takes, and every model the agent offers, the one its session uses
// checked. The effort comes first, as the models may be many.

import { useState } from 'react';

import type { ModelChoice, ModelInUse } from '@/protocol';
import { ChoiceRow } from '@/ui/kit/choice-row';
import { Group, ListRow } from '@/ui/kit/list';
import { Sheet } from '@/ui/kit/sheet';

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
      <Sheet open={open} title="Effort" onClose={close}>
        {model.efforts.map((each) => (
          <ChoiceRow
            key={each.id}
            label={each.name}
            chosen={each.id === current?.effort}
            onChoose={() => {
              close();
              onEffort(each.id);
            }}
          />
        ))}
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
      {models.map((each) => (
        <ChoiceRow
          key={each.id}
          label={each.name}
          chosen={each.id === current?.model}
          onChoose={() => {
            close();
            onModel(each);
          }}
        />
      ))}
    </Sheet>
  );
}
