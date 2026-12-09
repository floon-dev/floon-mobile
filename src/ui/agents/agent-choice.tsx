// Which agent to start: a segmented control in one row, as wide as the
// screen; with more agents than fit, a row that scrolls.

import { Pressable, ScrollView, Text, View } from 'react-native';

import { AGENT_NAMES, type AgentKind } from '@/protocol';

import { makeStyles } from '@/ui/kit/styles';
import { PRESSED_OPACITY, radius, space, type } from '@/ui/kit/theme';

/** Up to this many agents share one row; more scroll. */
const FITTING_AGENTS = 4;

interface Props {
  installed: AgentKind[];
  agent?: AgentKind;
  disabled: boolean;
  onChoose(agent: AgentKind): void;
}

export function AgentChoice({ installed, agent, disabled, onChoose }: Props) {
  const styles = useStyles();
  const fits = installed.length <= FITTING_AGENTS;
  const segments = installed.map((each) => (
    <Pressable
      key={each}
      accessibilityRole="radio"
      accessibilityState={{ selected: each === agent }}
      disabled={disabled}
      onPress={() => onChoose(each)}
      style={({ pressed }) => [
        styles.segment,
        fits ? styles.segmentFit : null,
        each === agent ? styles.segmentChosen : null,
        pressed ? styles.pressed : null,
      ]}
    >
      <Text
        style={[styles.segmentText, each === agent ? styles.segmentTextChosen : null]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {AGENT_NAMES[each]}
      </Text>
    </Pressable>
  ));
  return fits ? (
    <View style={styles.segments} accessibilityRole="radiogroup">
      {segments}
    </View>
  ) : (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.segmentsScroll}
      contentContainerStyle={styles.segmentsScrolling}
      accessibilityRole="radiogroup"
    >
      {segments}
    </ScrollView>
  );
}

const useStyles = makeStyles((theme) => ({
  pressed: { opacity: PRESSED_OPACITY },
  segments: {
    flexDirection: 'row',
    gap: space.xs,
    padding: space.xs,
    borderRadius: radius.l,
    backgroundColor: theme.surface,
  },
  segmentsScroll: { flexGrow: 0, borderRadius: radius.l, backgroundColor: theme.surface },
  segmentsScrolling: { gap: space.xs, padding: space.xs },
  segment: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.m,
    borderRadius: radius.m,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  // Each as wide as its name, and what is left shared equally: the same room around every name.
  segmentFit: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', paddingHorizontal: space.s + 2 },
  segmentChosen: { backgroundColor: theme.raised, borderColor: theme.primary },
  segmentText: { ...type.callout, fontWeight: '500', color: theme.secondary },
  segmentTextChosen: { color: theme.text },
}));
