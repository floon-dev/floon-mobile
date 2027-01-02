// A switch, as the app draws it everywhere: on in the primary color.

import { Switch } from 'react-native';

import { useTheme } from './theme';

export function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange(on: boolean): void }) {
  const theme = useTheme();
  return (
    <Switch
      accessibilityLabel={label}
      value={on}
      onValueChange={onChange}
      trackColor={{ true: theme.primary, false: theme.separator }}
      thumbColor={theme.surface}
    />
  );
}
