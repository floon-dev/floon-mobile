// The images a tool returned to the agent, under its call: a screenshot it
// took, a picture it opened. As thumbnails that open whole; floon sends
// each when first shown.

import { Image } from 'expo-image';
import { createContext, memo, use, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useReadsImages, useToolImage } from '@/floon/hooks';
import type { PaneId } from '@/protocol';
import { PhotosIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type, useTheme } from '@/ui/kit/theme';

import { ImageViewer, type Shown } from './image-viewer';
import { ShownMachine } from './prompt-files';

/** The pane and session whose conversation is shown, for fetching its images. */
export const ShownSession = createContext<{ pane: PaneId; session: string } | null>(null);

/** How tall a thumbnail is; its width follows the image's shape, within these. */
const THUMBNAIL_HEIGHT = 200;
const NARROWEST = 0.4;
const WIDEST = 1.6;
/** The shape a thumbnail has while its image loads. */
const LOADING_SHAPE = 0.75;

export const ToolImages = memo(function ToolImages({ tool, count }: { tool: string; count: number }) {
  const styles = useStyles();
  const machine = use(ShownMachine);
  const shown = use(ShownSession);
  const reads = useReadsImages(machine);
  const [open, setOpen] = useState<Shown | null>(null);
  if (!shown || !reads) return null;
  return (
    <View style={styles.images}>
      {Array.from({ length: count }, (_, index) => (
        <Thumbnail key={index} tool={tool} index={index} count={count} onOpen={setOpen} />
      ))}
      {open ? <ImageViewer shown={open} onClose={() => setOpen(null)} /> : null}
    </View>
  );
});

interface ThumbnailProps {
  tool: string;
  index: number;
  count: number;
  onOpen(shown: Shown): void;
}

function Thumbnail({ tool, index, count, onOpen }: ThumbnailProps) {
  const styles = useStyles();
  const theme = useTheme();
  const machine = use(ShownMachine);
  const { pane, session } = use(ShownSession)!;
  const image = useToolImage(machine, { pane, session, tool, index });
  // Shown whole, in its own shape: a phone's screenshot tall, a page's wide.
  const [shape, setShape] = useState(LOADING_SHAPE);
  const name = count === 1 ? 'Image' : `Image ${index + 1}`;
  if (image.failed) {
    return (
      <View style={[styles.thumbnail, styles.gone]} accessibilityLabel={`${name}, no longer at hand`}>
        <PhotosIcon color={theme.secondary} size={20} />
        <Text style={styles.goneText}>No longer at hand</Text>
        <View style={styles.outline} pointerEvents="none" />
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => image.uri && onOpen({ uri: image.uri, name })}
      disabled={!image.uri}
      accessibilityRole="imagebutton"
      accessibilityLabel={name}
      style={[styles.thumbnail, { aspectRatio: shape }]}
    >
      {image.uri ? (
        <Image
          source={{ uri: image.uri }}
          style={styles.fill}
          contentFit="cover"
          transition={150}
          recyclingKey={`${tool}-${index}`}
          onLoad={({ source }) => {
            if (source.width > 0 && source.height > 0) {
              setShape(Math.min(WIDEST, Math.max(NARROWEST, source.width / source.height)));
            }
          }}
        />
      ) : (
        <ActivityIndicator color={theme.secondary} />
      )}
      {/* The outline over the image: Android clips what is inside a border at its outer curve, and the image would cover it at the corners. */}
      <View style={styles.outline} pointerEvents="none" />
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => ({
  images: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, paddingTop: space.xs },
  thumbnail: {
    height: THUMBNAIL_HEIGHT,
    borderRadius: radius.m,
    overflow: 'hidden',
    backgroundColor: theme.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { width: '100%', height: '100%', borderRadius: radius.m },
  // A screenshot of a page as light as the app's still stands apart.
  outline: { ...StyleSheet.absoluteFill, borderRadius: radius.m, borderWidth: 1, borderColor: theme.separator },
  gone: { aspectRatio: LOADING_SHAPE, gap: space.xs, padding: space.s },
  goneText: { ...type.caption, color: theme.secondary, textAlign: 'center' },
}));
