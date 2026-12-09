// What the composer's ＋ opens: a sheet from the bottom to take a photo,
// or to choose photos or files, as messengers offer them.

import { Pressable, Text, View } from 'react-native';

import { CameraIcon, FileIcon, PhotosIcon } from '@/ui/kit/icons';
import { Sheet } from '@/ui/kit/sheet';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type, useTheme } from '@/ui/kit/theme';

export type Source = 'camera' | 'photos' | 'files';

interface Props {
  open: boolean;
  onPick(source: Source): void;
  onClose(): void;
}

const SOURCES = [
  { source: 'camera', label: 'Camera', Icon: CameraIcon },
  { source: 'photos', label: 'Photos', Icon: PhotosIcon },
  { source: 'files', label: 'Files', Icon: FileIcon },
] as const;

export function AttachSheet({ open, onPick, onClose }: Props) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <Sheet open={open} onClose={onClose}>
      <View style={styles.sources}>
        {SOURCES.map(({ source, label, Icon }) => (
          <Pressable
            key={source}
            accessibilityRole="button"
            onPress={() => onPick(source)}
            style={({ pressed }) => [styles.source, pressed ? styles.pressed : null]}
          >
            <View style={styles.icon}>
              <Icon color={theme.primaryInk} size={26} />
            </View>
            <Text style={styles.label}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((theme) => ({
  sources: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: space.xs },
  source: { alignItems: 'center', gap: space.s, padding: space.s, borderRadius: radius.m, minWidth: 88 },
  pressed: { backgroundColor: theme.raised },
  icon: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.raised,
  },
  label: { ...type.footnote, fontWeight: '600', color: theme.text },
}));
