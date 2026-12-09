// What shows where a screen, or a part of one, failed to draw: what
// happened, and a way to try again, instead of a white app.

import { Component, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Button } from './button';
import { makeStyles } from './styles';
import { space, type } from './theme';

/** A whole screen failed: what Expo Router shows in its place, as `ErrorBoundary`. */
export function CrashView({ error, retry }: { error: Error; retry(): Promise<void> }) {
  const styles = useStyles();
  return (
    <View style={styles.screen} accessibilityRole="alert">
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.detail} selectable>
        {error.message}
      </Text>
      <Button kind="primary" title="Try again" onPress={() => void retry()} />
    </View>
  );
}

/**
 * One part failed, e.g. a row of a conversation: it says so in its place,
 * and the rest of the screen stays. It tries again once `of`, what it
 * shows, changes: lists reuse their rows for other items.
 */
export class Contained extends Component<{ of: unknown; children: ReactNode }, { failed: boolean; of: unknown }> {
  state = { failed: false, of: this.props.of };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: { of: unknown }, state: { of: unknown }) {
    return props.of === state.of ? null : { failed: false, of: props.of };
  }

  render() {
    return this.state.failed ? <PartFailed /> : this.props.children;
  }
}

function PartFailed() {
  const styles = useStyles();
  return <Text style={styles.part}>This could not be shown.</Text>;
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, justifyContent: 'center', gap: space.m, padding: space.xl, backgroundColor: theme.background },
  title: { ...type.heading, color: theme.text, textAlign: 'center' },
  detail: { ...type.footnote, color: theme.secondary, textAlign: 'center', paddingBottom: space.m },
  part: { ...type.footnote, color: theme.secondary, fontStyle: 'italic' },
}));
