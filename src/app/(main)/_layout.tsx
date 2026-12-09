// The app's main place: the agent open, with every other one in a side
// panel that ≡ or a swipe from the left edge opens.

import { Drawer } from 'expo-router/drawer';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';

import { useAgents, useFloonList, useLoaded } from '@/floon/hooks';
import type { AgentAddress } from '@/floon/last-agent';
import { MenuIcon } from '@/ui/icons';
import { SidePanel } from '@/ui/side-panel';
import { makeStyles } from '@/ui/styles';
import { FONTS, space, useTheme } from '@/ui/theme';

export default function MainLayout() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const floons = useFloonList();
  const loaded = useLoaded();
  // Before the first pairing there is nothing to switch to.
  const paired = !loaded || floons.length > 0;
  return (
    <Drawer
      backBehavior="none"
      drawerContent={({ state, navigation }) => (
        <SidePanel open={openAgent(state.routes[state.index]?.params)} close={() => navigation.closeDrawer()} />
      )}
      screenOptions={({ navigation, route }) => ({
        // Slid aside on iOS, as its chat apps do; over the screen on Android, as Material's.
        drawerType: Platform.OS === 'ios' ? 'slide' : 'front',
        drawerStyle: { width: '84%', maxWidth: 360, backgroundColor: theme.background },
        overlayColor: theme.scrim,
        swipeEnabled: paired,
        // A swipe to the right anywhere opens it, as in chat apps: the edges
        // are the system's, whose swipe from them goes back.
        swipeEdgeWidth: width,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.text,
        headerTitleAlign: 'center',
        headerTitleStyle: { fontFamily: FONTS.roundBold },
        headerLeft: paired
          ? () => <MenuButton open={openAgent(route.params)} onPress={() => navigation.openDrawer()} />
          : () => null,
      })}
    >
      <Drawer.Screen name="index" options={{ title: 'floon' }} />
      <Drawer.Screen name="agent/[floon]/[pane]" options={{ title: '' }} />
    </Drawer>
  );
}

/** The agent a route shows, if it shows one. */
function openAgent(params: object | undefined): AgentAddress | undefined {
  if (params && 'floon' in params && 'pane' in params && typeof params.floon === 'string' && typeof params.pane === 'string') {
    return { floon: params.floon, pane: params.pane };
  }
  return undefined;
}

/** ≡, with a dot when an agent other than the one open needs you. */
function MenuButton({ open, onPress }: { open?: AgentAddress; onPress(): void }) {
  const theme = useTheme();
  const styles = useStyles();
  const agents = useAgents();
  const waiting = agents.some(
    (agent) => agent.status === 'needs_input' && !(agent.floon === open?.floon && agent.pane === open?.pane),
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={waiting ? 'Agents, one needs you' : 'Agents'}
      hitSlop={8}
      onPress={onPress}
      style={styles.menu}
    >
      <MenuIcon color={theme.text} />
      {waiting ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  menu: { paddingHorizontal: space.l, paddingVertical: space.s },
  dot: {
    position: 'absolute',
    top: space.s - 2,
    right: space.l - 4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.needs,
    borderWidth: 2,
    borderColor: theme.background,
  },
}));
