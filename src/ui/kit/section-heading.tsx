// The small heading over a group of rows, the same in every list: settings,
// the agents of a machine, a sheet's choices. Where it sits is the list's
// to say.

import type { ReactNode } from 'react';
import { type StyleProp, Text, View, type ViewStyle } from 'react-native';

import { makeStyles } from './styles';
import { space, type } from './theme';

interface Props {
  children: string;
  /** Before the words, e.g. a machine's icon. */
  icon?: ReactNode;
  /** At the end, quieter: e.g. that the machine is offline. */
  note?: string;
  /** What needs the user is headed in its color. */
  needs?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SectionHeading({ children, icon, note, needs, style }: Props) {
  const styles = useStyles();
  return (
    <View style={[styles.heading, style]} accessibilityRole="header">
      {icon}
      <Text style={[styles.text, needs ? styles.needs : null]} numberOfLines={1}>
        {children}
      </Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  heading: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  text: { ...type.footnote, fontWeight: '600', color: theme.secondary, flex: 1 },
  needs: { color: theme.needs },
  note: { ...type.footnote, color: theme.secondary },
}));
