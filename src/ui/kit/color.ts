// Colors on the OKLCH wheel, as floon's terminal interface picks them:
// the same hue reads alike in light and dark, at a lightness and chroma
// that keep text legible on each.

/** Hues in degrees, as in floon (crates/tui/src/theme.rs). */
export const HUES = { accent: 278, success: 152, attention: 58, danger: 18 } as const;

/** The hues projects are told apart by, named as floon names them. */
export const PROJECT_HUES = {
  red: 22,
  orange: 48,
  amber: 72,
  yellow: 98,
  lime: 125,
  green: 148,
  emerald: 165,
  teal: 188,
  cyan: 210,
  sky: 232,
  blue: 255,
  indigo: 275,
  violet: 295,
  purple: 315,
  fuchsia: 335,
  pink: 355,
} as const;

/** The name of a project's hue. */
export type ProjectHue = keyof typeof PROJECT_HUES;

/** Lightness and chroma: bright and soft on dark, deeper on light. */
export const TONES = { dark: { lightness: 0.79, chroma: 0.12 }, light: { lightness: 0.56, chroma: 0.15 } } as const;

/** `#rrggbb` of an OKLCH color, clipped to sRGB. */
export function oklch(lightness: number, chroma: number, hue: number): string {
  const h = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(h);
  const b = chroma * Math.sin(h);
  const l_ = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return `#${linear
    .map((c) => {
      const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
      return Math.round(Math.min(1, Math.max(0, v)) * 255)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;
}
