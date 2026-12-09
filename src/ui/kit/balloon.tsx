// floon's balloon, as its icon draws it.

import Svg, { Ellipse, Path, Rect } from 'react-native-svg';

import { CORAL, CORAL_INK as INK } from './theme';

export function Balloon({ size = 96 }: { size?: number }) {
  return (
    <Svg width={size} height={size * (124 / 120)} viewBox="10 4 100 120" accessibilityLabel="floon">
      <Path d="M60 6 C92 6 108 32 108 58 C108 88 84 108 60 112 C36 108 12 88 12 58 C12 32 28 6 60 6 Z" fill={CORAL} />
      <Ellipse cx={36} cy={32} rx={7} ry={12} transform="rotate(30 36 32)" fill="#FFFFFF" opacity={0.35} />
      <Rect x={40} y={48} width={9} height={18} rx={2.5} fill={INK} />
      <Rect x={71} y={48} width={9} height={18} rx={2.5} fill={INK} />
      <Path d="M51 78 Q60 85 69 78" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
      <Path d="M54 121 L66 121 L60 111 Z" fill={CORAL} />
    </Svg>
  );
}
