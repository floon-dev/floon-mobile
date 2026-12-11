// A project's web app in the app's browser, at the same address as on the
// computer: floon carries the browser's connections there. Under it,
// back, forward and reload; above it, the servers its pages reached for
// that the project does not allow yet, to allow with a tap.

import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { allowOrigin, type Browser, openBrowser } from '@/floon/actions';
import { useRefusedOrigins } from '@/floon/hooks';
import { tap } from '@/ui/kit/haptics';
import { BackIcon, ForwardIcon, ReloadIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { attempt } from '@/ui/kit/tell';
import { DISABLED_OPACITY, PRESSED_OPACITY, space, type, useTheme } from '@/ui/kit/theme';

interface Props {
  machine: string;
  project: string;
  /** Where it opens. */
  address: string;
  /** The hosts that go to floon. */
  hosts: string[];
  /** Whether it shows: back goes back in it only then. */
  shown: boolean;
  /** Back with nowhere to go back to: to the conversation. */
  onLeave(): void;
}

export function WebApp({ machine, project, address, hosts, shown, onLeave }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  const web = useRef<WebView<object>>(null);
  // The browser, open, or why it did not open.
  const [opened, setOpened] = useState<{ browser?: Browser; failed?: string }>();
  // The browser once it reaches the hosts: only then does the page load,
  // or it would reach for the phone itself.
  const [routedFor, setRoutedFor] = useState<Browser>();
  const [at, setAt] = useState<WebViewNavigation>();
  const refused = useRefusedOrigins(machine, project);
  // The same hosts, however often the project changes.
  const routed = hosts.join(' ');

  useEffect(() => {
    let close: (() => void) | undefined;
    let current = true;
    openBrowser(machine, project).then(
      (browser) => {
        if (current) {
          close = browser.close;
          setOpened({ browser });
        } else {
          browser.close();
        }
      },
      (error: unknown) => current && setOpened({ failed: messageOf(error) }),
    );
    return () => {
      current = false;
      close?.();
    };
  }, [machine, project]);

  // The hosts change, as when a server is allowed: the browser reaches them,
  // and keeps its page.
  const browser = opened?.browser;
  useEffect(() => {
    if (!browser) return;
    let current = true;
    browser.route(routed.split(' ')).then(
      () => current && setRoutedFor(browser),
      (error: unknown) => current && setOpened({ failed: messageOf(error) }),
    );
    return () => {
      current = false;
    };
  }, [browser, routed]);

  // Once floon allows a server the page reached for, the page loads again:
  // not before, as floon ends the web app's connections when it changes.
  const wasRefused = useRef(refused);
  useEffect(() => {
    if (wasRefused.current.some((origin) => !refused.includes(origin))) web.current?.reload();
    wasRefused.current = refused;
  }, [refused]);

  // Android's back goes back in the web app first.
  useEffect(() => {
    if (!shown) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (at?.canGoBack) web.current?.goBack();
      else onLeave();
      return true;
    });
    return () => subscription.remove();
  }, [shown, at?.canGoBack, onLeave]);

  const failed = opened?.failed;
  if (failed) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>{failed}</Text>
      </View>
    );
  }
  return (
    <View style={styles.screen}>
      {refused.map((origin) => (
        <View key={origin} style={styles.refused}>
          <Text style={styles.refusedText} numberOfLines={2}>
            The page tried to reach {origin}, which this project does not allow.
          </Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              tap();
              attempt(`${origin} was not allowed`, () => allowOrigin(machine, project, origin));
            }}
            style={({ pressed }) => (pressed ? styles.pressed : null)}
          >
            <Text style={styles.allow}>Allow</Text>
          </Pressable>
        </View>
      ))}
      {browser && routedFor === browser ? (
        <WebView<object>
          ref={web}
          source={{ uri: address }}
          // floon asks Android's browser to prove itself, once: with the key,
          // which it hands only to the proxy (patches/react-native-webview).
          // iOS's has it from the proxy's configuration.
          basicAuthCredential={Platform.OS === 'android' ? browser.credential : undefined}
          style={styles.web}
          onNavigationStateChange={setAt}
          allowsBackForwardNavigationGestures
          setSupportMultipleWindows={false}
          pullToRefreshEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={styles.loading}>
              <ActivityIndicator />
            </View>
          )}
        />
      ) : (
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      )}
      <View style={[styles.bar, { paddingBottom: bottom }]}>
        <BarButton label="Back" disabled={!at?.canGoBack} onPress={() => web.current?.goBack()}>
          <BackIcon color={theme.text} />
        </BarButton>
        <BarButton label="Forward" disabled={!at?.canGoForward} onPress={() => web.current?.goForward()}>
          <ForwardIcon color={theme.text} />
        </BarButton>
        <Text style={styles.path} numberOfLines={1}>
          {pathOf(at?.url ?? address)}
        </Text>
        <BarButton label="Reload" onPress={() => web.current?.reload()}>
          <ReloadIcon color={theme.text} />
        </BarButton>
      </View>
    </View>
  );
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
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
      style={({ pressed }) => [styles.barButton, disabled ? styles.disabled : pressed ? styles.pressed : null]}
    >
      {children}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  web: { flex: 1, backgroundColor: theme.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  loading: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: { ...type.callout, color: theme.secondary, textAlign: 'center' },
  refused: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.s,
    backgroundColor: theme.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.separator,
  },
  refusedText: { ...type.footnote, color: theme.text, flex: 1 },
  allow: { ...type.callout, fontWeight: '600', color: theme.primaryInk },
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
  barButton: { padding: space.s },
  path: { ...type.footnote, color: theme.secondary, flex: 1, textAlign: 'center' },
  pressed: { opacity: PRESSED_OPACITY },
  disabled: { opacity: DISABLED_OPACITY },
}));
