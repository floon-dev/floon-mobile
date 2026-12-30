// The app's icons: Lucide's (lucide.dev), one style on every platform,
// each imported on its own so that only those used are bundled. Where a
// platform has a convention of its own, the icon follows it there.

import ArrowDown from 'lucide-react-native/icons/arrow-down';
import Ban from 'lucide-react-native/icons/ban';
import Camera from 'lucide-react-native/icons/camera';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Clock from 'lucide-react-native/icons/clock';
import Copy from 'lucide-react-native/icons/copy';
import FileIconShape from 'lucide-react-native/icons/file';
import Globe from 'lucide-react-native/icons/globe';
import ImageShape from 'lucide-react-native/icons/image';
import LoaderCircle from 'lucide-react-native/icons/loader-circle';
import Lock from 'lucide-react-native/icons/lock';
import Menu from 'lucide-react-native/icons/menu';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Monitor from 'lucide-react-native/icons/monitor';
import Pencil from 'lucide-react-native/icons/pencil';
import Plus from 'lucide-react-native/icons/plus';
import RotateCw from 'lucide-react-native/icons/rotate-cw';
import SendHorizontal from 'lucide-react-native/icons/send-horizontal';
import Settings from 'lucide-react-native/icons/settings';
import Share from 'lucide-react-native/icons/share';
import Share2 from 'lucide-react-native/icons/share-2';
import Smartphone from 'lucide-react-native/icons/smartphone';
import Square from 'lucide-react-native/icons/square';
import SunMoon from 'lucide-react-native/icons/sun-moon';
import UsersRound from 'lucide-react-native/icons/users-round';
import X from 'lucide-react-native/icons/x';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

interface Props {
  color: string;
  size?: number;
}

export function SettingsIcon({ color, size = 24 }: Props) {
  return <Settings color={color} size={size} strokeWidth={2} />;
}

/** Opens the side panel. */
export function MenuIcon({ color, size = 24 }: Props) {
  return <Menu color={color} size={size} strokeWidth={2} />;
}

/** Opens a choice. */
export function ChevronDownIcon({ color, size = 18 }: Props) {
  return <ChevronDown color={color} size={size} strokeWidth={2.25} />;
}

/** A machine floon runs on: a laptop, a server. */
export function MachineIcon({ color, size = 18 }: Props) {
  return <Monitor color={color} size={size} strokeWidth={2} />;
}

/** Kept secret: encrypted. */
export function LockIcon({ color, size = 14 }: Props) {
  return <Lock color={color} size={size} strokeWidth={2.25} />;
}

/** The phone the app runs on. */
export function PhoneIcon({ color, size = 18 }: Props) {
  return <Smartphone color={color} size={size} strokeWidth={2} />;
}

/** Light or dark. */
export function AppearanceIcon({ color, size = 18 }: Props) {
  return <SunMoon color={color} size={size} strokeWidth={2} />;
}

/** A web app: the browser. */
export function WebIcon({ color, size = 22 }: Props) {
  return <Globe color={color} size={size} strokeWidth={2} />;
}

/** The conversation with an agent. */
export function ChatIcon({ color, size = 22 }: Props) {
  return <MessageCircle color={color} size={size} strokeWidth={2} />;
}

/** Back: in a browser, a sheet. */
export function BackIcon({ color, size = 22 }: Props) {
  return <ChevronLeft color={color} size={size} strokeWidth={2.25} />;
}

/** Forward, in a browser. */
export function ForwardIcon({ color, size = 22 }: Props) {
  return <ChevronRight color={color} size={size} strokeWidth={2.25} />;
}

/** Loads a page again. */
export function ReloadIcon({ color, size = 18 }: Props) {
  return <RotateCw color={color} size={size} strokeWidth={2.25} />;
}

export function PlusIcon({ color, size = 24 }: Props) {
  return <Plus color={color} size={size} strokeWidth={2.25} />;
}

export function CheckIcon({ color, size = 20 }: Props) {
  return <Check color={color} size={size} strokeWidth={2.5} />;
}

/** A paper plane, filled, as messengers draw it: sends what was written. */
export function SendIcon({ color, size = 22 }: Props) {
  return <SendHorizontal color={color} fill={color} size={size} strokeWidth={1.5} />;
}

/** A square, filled: stops what runs. */
export function StopIcon({ color, size = 16 }: Props) {
  return <Square color={color} fill={color} size={size} strokeWidth={2} />;
}

/**
 * The end of a row that opens another screen: a chevron on iOS, as its
 * lists show; nothing on Android, whose lists show none.
 */
export function Disclosure({ color }: { color: string }) {
  return Platform.OS === 'ios' ? <ChevronRight color={color} size={18} strokeWidth={2.25} /> : null;
}

export function CameraIcon({ color, size = 24 }: Props) {
  return <Camera color={color} size={size} strokeWidth={2} />;
}

export function PhotosIcon({ color, size = 24 }: Props) {
  return <ImageShape color={color} size={size} strokeWidth={2} />;
}

export function FileIcon({ color, size = 24 }: Props) {
  return <FileIconShape color={color} size={size} strokeWidth={2} />;
}

/** Takes away: a chosen file, a sheet. */
export function CloseIcon({ color, size = 14 }: Props) {
  return <X color={color} size={size} strokeWidth={2.75} />;
}

export function CopyIcon({ color, size = 18 }: Props) {
  return <Copy color={color} size={size} strokeWidth={2} />;
}

/** Share, as each platform draws it: a box with an arrow on iOS, three joined dots on Android. */
export function ShareIcon({ color, size = 18 }: Props) {
  const Icon = Platform.OS === 'ios' ? Share : Share2;
  return <Icon color={color} size={size} strokeWidth={2} />;
}

export function ArrowDownIcon({ color, size = 20 }: Props) {
  return <ArrowDown color={color} size={size} strokeWidth={2.25} />;
}

/** Something failed. */
export function CrossIcon({ color, size = 14 }: Props) {
  return <X color={color} size={size} strokeWidth={2.5} />;
}

/** Something was not allowed. */
export function BanIcon({ color, size = 14 }: Props) {
  return <Ban color={color} size={size} strokeWidth={2.5} />;
}

/** Something waits its turn. */
export function ClockIcon({ color, size = 12 }: Props) {
  return <Clock color={color} size={size} strokeWidth={2.25} />;
}

/** A turning circle, turned on the UI thread: something under way. */
export function SpinnerIcon({ color, size = 14 }: Props) {
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withRepeat(withTiming(360, { duration: 900, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(turn);
  }, [turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return (
    <Animated.View style={style}>
      <LoaderCircle color={color} size={size} strokeWidth={2.5} />
    </Animated.View>
  );
}

/** People: a session shared, who is in it. */
export function PeopleIcon({ color, size = 18 }: Props) {
  return <UsersRound color={color} size={size} strokeWidth={2} />;
}

/** Writing: who may write in a shared session. */
export function WriteIcon({ color, size = 14 }: Props) {
  return <Pencil color={color} size={size} strokeWidth={2.25} />;
}
