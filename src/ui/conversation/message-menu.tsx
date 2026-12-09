// What a long press on one's own message offers, as messengers do: the
// screen dims but for the message, which lifts a little, and a small menu
// beside it copies or shares what it says.

import { type ComponentRef, type ReactNode, useRef, useState } from 'react';
import { Modal, Pressable, Share, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCopy } from '@/ui/kit/copy';
import { hold } from '@/ui/kit/haptics';
import { CheckIcon, CopyIcon, ShareIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type, useTheme } from '@/ui/kit/theme';

/** The menu's height, to place it above the message or else below. */
const MENU = 48;

/** How long "Copied" shows before the menu closes. */
const COPIED_FOR = 400;

interface Place {
  /** The menu's. */
  top: number;
  right: number;
  /** The message's, shown again over the dimmed screen. */
  message: { left: number; top: number; width: number };
}

/** `children`, a message saying `text`, that a long press opens the menu on. */
export function MessageMenu({ text, label, children }: { text: string; label: string; children: ReactNode }) {
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const message = useRef<ComponentRef<typeof View>>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [copied, copy] = useCopy();

  const open = () => {
    message.current?.measureInWindow((x, y, w, h) => {
      hold();
      const above = y - MENU - space.s;
      const top = above > insets.top + space.m ? above : y + h + space.s;
      setPlace({ top, right: Math.max(space.m, width - (x + w)), message: { left: x, top: y, width: w } });
    });
  };
  const close = () => setPlace(null);

  return (
    <>
      <Pressable
        ref={message}
        onLongPress={open}
        delayLongPress={350}
        accessibilityLabel={label}
        accessibilityHint="Long press to copy or share"
        accessibilityActions={[{ name: 'longpress', label: 'Copy or share' }]}
        onAccessibilityAction={open}
        style={place ? styles.hidden : null}
      >
        {children}
      </Pressable>
      <Modal visible={!!place} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
        <Pressable
          style={styles.backdrop}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close the menu"
        >
          <Animated.View entering={FadeIn.duration(120)} style={styles.dim} />
        </Pressable>
        {place ? (
          <View style={[styles.message, place.message]} pointerEvents="none">
            {children}
          </View>
        ) : null}
        {place ? (
          <Animated.View entering={ZoomIn.duration(140)} style={[styles.menu, { top: place.top, right: place.right }]}>
            <Item
              label={copied ? 'Copied' : 'Copy'}
              icon={copied ? <CheckIcon color={theme.done} size={18} /> : <CopyIcon color={theme.text} />}
              onPress={async () => {
                await copy(text);
                setTimeout(close, COPIED_FOR);
              }}
            />
            <View style={styles.divider} />
            <Item
              label="Share"
              icon={<ShareIcon color={theme.text} />}
              onPress={() => {
                close();
                void Share.share({ message: text });
              }}
            />
          </Animated.View>
        ) : null}
      </Modal>
    </>
  );
}

function Item({ label, icon, onPress }: { label: string; icon: ReactNode; onPress(): void }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.item, pressed ? styles.pressed : null]}
    >
      {icon}
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  hidden: { opacity: 0 },
  message: { position: 'absolute', transform: [{ scale: 1.02 }] },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  dim: { flex: 1, backgroundColor: theme.scrim },
  menu: {
    position: 'absolute',
    height: MENU,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: radius.m,
    backgroundColor: theme.surface,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: theme.viewer,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.l },
  pressed: { backgroundColor: theme.raised },
  label: { ...type.callout, fontWeight: '500', color: theme.text },
  divider: { width: 1, marginVertical: space.s, backgroundColor: theme.separator },
}));
