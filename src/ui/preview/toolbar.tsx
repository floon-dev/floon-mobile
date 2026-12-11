// Under a web app: back, forward, where it is, and reload.

import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WebViewNavigation } from 'react-native-webview';

import { BackIcon, ForwardIcon, ReloadIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { DISABLED_OPACITY, PRESSED_OPACITY, space, type, useTheme } from '@/ui/kit/theme';

interface Props {
  /** Where the web app is now, once it navigated. */
  at: WebViewNavigation | undefined;
  /** Where it opened. */
  address: string;
  onBack(): void;
  onForward(): void;
  onReload(): void;
}

export function Toolbar({ at, address, onBack, onForward, onReload }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: bottom }]}>
      <BarButton label="Back" disabled={!at?.canGoBack} onPress={onBack}>
        <BackIcon color={theme.text} />
      </BarButton>
      <BarButton label="Forward" disabled={!at?.canGoForward} onPress={onForward}>
        <ForwardIcon color={theme.text} />
      </BarButton>
      <Text style={styles.path} numberOfLines={1}>
        {pathOf(at?.url ?? address)}
      </Text>
      <BarButton label="Reload" onPress={onReload}>
        <ReloadIcon color={theme.text} />
      </BarButton>
    </View>
  );
}

/** An address as the bar shows it: without `http://`, and without a lone `/`. */
function pathOf(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

interface BarButtonProps {
  label: string;
  disabled?: boolean;
  onPress(): void;
  children: React.ReactNode;
}

function BarButton({ label, disabled, onPress, children }: BarButtonProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.button, disabled ? styles.disabled : pressed ? styles.pressed : null]}
    >
      {children}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.s,
    paddingTop: space.xs,
    borderTopWidth: 1,
    borderTopColor: theme.separator,
    backgroundColor: theme.background,
  },
  button: { padding: space.s },
  path: { ...type.footnote, color: theme.secondary, flex: 1, textAlign: 'center' },
  pressed: { opacity: PRESSED_OPACITY },
  disabled: { opacity: DISABLED_OPACITY },
}));
