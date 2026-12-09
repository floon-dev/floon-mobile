// A project's color, as a short bar before its name.

import { View } from 'react-native';

import { makeStyles } from './styles';

export function ProjectBar({ color }: { color: string }) {
  const styles = useStyles();
  return <View style={[styles.bar, { backgroundColor: color }]} />;
}

const useStyles = makeStyles(() => ({ bar: { width: 4, height: 20, borderRadius: 2 } }));
