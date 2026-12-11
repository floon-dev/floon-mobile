// A project's web app in the app's browser, at the same address as on the
// computer: floon carries the browser's connections there. Under it,
// back, forward and reload; above it, the servers its pages reached for
// that the project does not allow yet, to allow with a tap.

import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, Text, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { useRefusedOrigins } from '@/floon/hooks';
import { makeStyles } from '@/ui/kit/styles';
import { space, type } from '@/ui/kit/theme';

import { RefusedOrigins } from './refused-origins';
import { Toolbar } from './toolbar';
import { useBrowser } from './use-browser';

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
  const web = useRef<WebView<object>>(null);
  const opened = useBrowser(machine, project, hosts);
  const [at, setAt] = useState<WebViewNavigation>();
  const refused = useRefusedOrigins(machine, project);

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

  if (opened && 'failed' in opened) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>{opened.failed}</Text>
      </View>
    );
  }
  return (
    <View style={styles.screen}>
      <RefusedOrigins machine={machine} project={project} origins={refused} />
      {opened ? (
        <WebView<object>
          ref={web}
          source={{ uri: address }}
          // floon asks Android's browser to prove itself, once: with the key,
          // which it hands only to the proxy (patches/react-native-webview).
          // iOS's has it from the proxy's configuration.
          basicAuthCredential={Platform.OS === 'android' ? opened.browser.credential : undefined}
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
      <Toolbar
        at={at}
        address={address}
        onBack={() => web.current?.goBack()}
        onForward={() => web.current?.goForward()}
        onReload={() => web.current?.reload()}
      />
    </View>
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
}));
