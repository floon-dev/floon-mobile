// The files that came with a prompt, over its bubble as chat apps show
// them: photos as thumbnails that open whole, other files as cards that
// open in the app the phone has for them. floon sends each when first
// shown; after a week it no longer keeps them, and they show by name.

import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { createContext, memo, use, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { keptFile } from '@/floon/actions';
import { useKeptFile } from '@/floon/hooks';
import type { PromptFile } from '@/protocol';
import { FileIcon, PhotosIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { tell } from '@/ui/kit/tell';
import { radius, space, type, useTheme } from '@/ui/kit/theme';

import { ImageViewer, type Shown } from './image-viewer';

/** The floon whose conversation is shown, for fetching its files. */
export const ShownMachine = createContext('');

/** Photos, by their names: what the phone shows itself. */
const PHOTO = /\.(png|jpe?g|gif|webp|heic|heif)$/i;

const THUMBNAIL = 120;

export const PromptFiles = memo(function PromptFiles({ files }: { files: PromptFile[] }) {
  const styles = useStyles();
  const [shown, setShown] = useState<Shown | null>(null);
  const photos = files.filter((file) => PHOTO.test(file.name));
  const others = files.filter((file) => !PHOTO.test(file.name));
  return (
    <>
      {photos.length > 0 ? (
        <View style={styles.photos}>
          {photos.map((file) => (
            <Thumbnail key={file.id} file={file} onOpen={setShown} />
          ))}
        </View>
      ) : null}
      {others.map((file) => (
        <FileCard key={file.id} file={file} />
      ))}
      {shown ? <ImageViewer shown={shown} onClose={() => setShown(null)} /> : null}
    </>
  );
});

function Thumbnail({ file, onOpen }: { file: PromptFile; onOpen(shown: Shown): void }) {
  const styles = useStyles();
  const theme = useTheme();
  const kept = useKeptFile(use(ShownMachine), file.id);
  if (kept.failed) return <FileCard file={file} gone />;
  return (
    <Pressable
      onPress={() => kept.uri && onOpen({ uri: kept.uri, name: file.name })}
      disabled={!kept.uri}
      accessibilityRole="imagebutton"
      accessibilityLabel={file.name}
      style={styles.thumbnail}
    >
      {kept.uri ? (
        <Image
          source={{ uri: kept.uri }}
          style={styles.fill}
          contentFit="cover"
          transition={150}
          recyclingKey={file.id}
        />
      ) : (
        <ActivityIndicator color={theme.secondary} />
      )}
    </Pressable>
  );
}

/** A file other than a photo, or a photo floon no longer keeps. */
function FileCard({ file, gone = false }: { file: PromptFile; gone?: boolean }) {
  const styles = useStyles();
  const theme = useTheme();
  const machine = use(ShownMachine);
  const [opening, setOpening] = useState(false);
  const Icon = PHOTO.test(file.name) ? PhotosIcon : FileIcon;

  const open = async () => {
    setOpening(true);
    try {
      await openFile(await keptFile(machine, file.id), file.name);
    } catch (error) {
      tell(`${file.name} cannot be opened`, error);
    } finally {
      setOpening(false);
    }
  };

  return (
    <Pressable
      onPress={open}
      disabled={gone || opening}
      accessibilityRole="button"
      accessibilityLabel={gone ? `${file.name}, no longer kept` : `Open ${file.name}`}
      style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
    >
      {opening ? <ActivityIndicator color={theme.secondary} /> : <Icon color={theme.secondary} size={20} />}
      <View style={styles.cardText}>
        <Text style={styles.cardName} numberOfLines={1}>
          {file.name}
        </Text>
        {gone ? <Text style={styles.cardDetail}>No longer kept</Text> : null}
      </View>
    </Pressable>
  );
}

/** Opens `file` in the app the phone has for it, or else offers it to share. */
async function openFile(file: File, name: string) {
  if (await file.canPreview().catch(() => false)) {
    await file.preview({ title: name });
  } else {
    await Sharing.shareAsync(file.uri, { dialogTitle: name });
  }
}

const useStyles = makeStyles((theme) => ({
  photos: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.xs },
  thumbnail: {
    width: THUMBNAIL,
    height: THUMBNAIL,
    borderRadius: radius.m,
    overflow: 'hidden',
    backgroundColor: theme.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { width: '100%', height: '100%' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    maxWidth: 260,
    minHeight: 52,
    paddingHorizontal: space.m,
    paddingVertical: space.s,
    borderRadius: radius.m,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.separator,
  },
  pressed: { backgroundColor: theme.raised },
  cardText: { flexShrink: 1 },
  cardName: { ...type.callout, fontWeight: '500', color: theme.text },
  cardDetail: { ...type.caption, color: theme.secondary },
}));
