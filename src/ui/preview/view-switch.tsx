// The header's switch between an agent's conversation and its project's
// web app.

import { Pressable } from 'react-native';

import { tap } from '@/ui/kit/haptics';
import { ChatIcon, WebIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { PRESSED_OPACITY, space, useTheme } from '@/ui/kit/theme';

/** Shows the web app's icon while the conversation shows, and the conversation's while the web app does. */
export function ViewSwitch({ web, onPress }: { web: boolean; onPress(): void }) {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={web ? 'Conversation' : 'Web app'}
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.switch, pressed ? styles.pressed : null]}
    >
      {web ? <ChatIcon color={theme.text} /> : <WebIcon color={theme.text} />}
    </Pressable>
  );
}

const useStyles = makeStyles(() => ({
  switch: { paddingHorizontal: space.l, paddingVertical: space.s },
  pressed: { opacity: PRESSED_OPACITY },
}));
