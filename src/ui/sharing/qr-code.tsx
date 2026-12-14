// A QR code of a link, for a camera to read: drawn as one path, dark on
// white in both modes, with the quiet border scanners need.

import { memo, useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { encode } from 'uqr';

import { makeStyles } from '@/ui/kit/styles';
import { radius, useTheme } from '@/ui/kit/theme';

/** Modules of white around the code, as scanners need. */
const QUIET = 2;

export const QrCode = memo(function QrCode({ text, size }: { text: string; size: number }) {
  const theme = useTheme();
  const styles = useStyles();
  const { modules, path } = useMemo(() => drawn(text), [text]);
  return (
    <View style={styles.card} accessibilityRole="image" accessibilityLabel="QR code of the link">
      <Svg width={size} height={size} viewBox={`0 0 ${modules} ${modules}`}>
        <Rect width={modules} height={modules} fill={theme.qr.paper} />
        <Path d={path} fill={theme.qr.ink} />
      </Svg>
    </View>
  );
});

/** The code of `text` as one path, one square per dark module. */
function drawn(text: string): { modules: number; path: string } {
  const { data } = encode(text, { ecc: 'M', border: QUIET });
  const squares: string[] = [];
  data.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) squares.push(`M${x} ${y}h1v1h-1z`);
    }),
  );
  return { modules: data.length, path: squares.join('') };
}

const useStyles = makeStyles((theme) => ({
  card: { alignSelf: 'center', borderRadius: radius.m, overflow: 'hidden', backgroundColor: theme.qr.paper },
}));
