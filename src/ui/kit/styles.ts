// Styles that follow the theme, built once per theme rather than on every
// render.

import { StyleSheet } from 'react-native';

import { type Theme, useTheme } from './theme';

/** The styles `StyleSheet.create` takes. */
type Styles = Parameters<typeof StyleSheet.create>[0];

/** A hook giving the styles `build` makes of the current theme. */
export function makeStyles<S extends Styles>(build: (theme: Theme) => S & Styles) {
  const built = new WeakMap<Theme, Readonly<S>>();
  return function useStyles(): Readonly<S> {
    const theme = useTheme();
    const cached = built.get(theme);
    if (cached) return cached;
    const styles = StyleSheet.create(build(theme));
    built.set(theme, styles);
    return styles;
  };
}
