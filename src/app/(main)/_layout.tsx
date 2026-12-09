// The app's main place: the agent open, with every other one in a side
// panel that ≡ or a swipe from the left edge opens.

import { Drawer } from 'expo-router/drawer';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';

import { useAgents, useMachines, useLoaded } from '@/floon/hooks';
import type { AgentAddress } from '@/phone/last-agent';
import { SidePanel } from '@/ui/agents/side-panel';
import { MenuIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { FONTS, space, useTheme } from '@/ui/kit/theme';

export default function MainLayout() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const machines = useMachines();
  const loaded = useLoaded();
  // Before the first pairing there is nothing to switch to.
  const paired = !loaded || machines.length > 0;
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
      <Drawer.Screen name="agent/[machine]/[pane]" options={{ title: '' }} />
    </Drawer>
  );
}

/** The agent a route shows, if it shows one. */
function openAgent(params: object | undefined): AgentAddress | undefined {
  const { machine, pane } = (params ?? {}) as { machine?: unknown; pane?: unknown };
  if (typeof machine === 'string' && typeof pane === 'string') {
    return { machine, pane };
  }
  return undefined;
}

/** ≡, with a dot when an agent other than the one open needs you. */
function MenuButton({ open, onPress }: { open?: AgentAddress; onPress(): void }) {
  const theme = useTheme();
  const styles = useStyles();
  const agents = useAgents();
  const waiting = agents.some(
    (agent) => agent.status === 'needs_input' && !(agent.machine === open?.machine && agent.pane === open?.pane),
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
