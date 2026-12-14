// Over every screen, what someone asks of the owner: to join one of their
// sessions or to write in it, the first of them, felt as it comes.

import { useEffect, useRef } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAsks } from '@/floon/hooks';
import { notice } from '@/ui/kit/haptics';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type } from '@/ui/kit/theme';

import { AskCard } from './ask-card';

export function AskBanner() {
  const styles = useStyles();
  const asks = useAsks();
  const { top, left, right } = useSafeAreaInsets();
  const first = asks[0];
  // Felt once for each ask that comes.
  const felt = useRef(new Set<string>());
  useEffect(() => {
    for (const ask of asks) {
      const key = `${ask.machine}/${ask.id}`;
      if (felt.current.has(key)) continue;
      felt.current.add(key);
      notice();
    }
  }, [asks]);
  if (!first) return null;
  return (
    <Animated.View
      key={`${first.machine}/${first.id}`}
      entering={FadeInUp}
      exiting={FadeOutUp}
      style={[styles.banner, { top: top + space.s, left: left + space.m, right: right + space.m }]}
    >
      <AskCard ask={first} />
      {asks.length > 1 ? (
        <View style={styles.more}>
          <Text style={styles.moreText}>{asks.length - 1} more waiting</Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

const useStyles = makeStyles((theme) => ({
  banner: {
    position: 'absolute',
    borderRadius: radius.l,
    backgroundColor: theme.surface,
    shadowColor: theme.shadow,
    shadowOpacity: 1,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  more: { alignItems: 'center', paddingBottom: space.m, marginTop: -space.s },
  moreText: { ...type.footnote, color: theme.secondary },
}));
