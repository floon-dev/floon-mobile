// What an agent changed in a file, as code review shows it: each part
// that changed with its line numbers, added lines green and removed ones
// red, and within a changed line the words that differ marked brighter.
// Wide lines scroll sideways together.

import { memo } from 'react';
import { Text, View } from 'react-native';
// From gesture-handler: the side panel opens with a sideways swipe anywhere, and
// only a gesture-handler ScrollView scrolls sideways before it.
import { ScrollView } from 'react-native-gesture-handler';

import type { DiffLine, FileChange } from '@/protocol';
import { makeStyles } from '@/ui/kit/styles';
import { radius, space, type } from '@/ui/kit/theme';

import { segments } from './diff';

export const DiffView = memo(function DiffView({ change }: { change: FileChange }) {
  const styles = useStyles();
  const left = change.added + change.removed - countChanged(change);
  return (
    <View style={styles.diff}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.lines}>
          {change.hunks.map((hunk, index) => (
            <View key={index}>
              {index > 0 ? <Text style={styles.gap}>⋯</Text> : null}
              {hunk.lines.map((line, at) => (
                <Line key={at} line={line} />
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
      {change.cut ? (
        <Text style={styles.cut}>
          {left > 0 ? `${left} more changed ${left === 1 ? 'line' : 'lines'} not shown` : 'More lines not shown'}
        </Text>
      ) : null}
    </View>
  );
});

function Line({ line }: { line: DiffLine }) {
  const styles = useStyles();
  const added = line.kind === 'added';
  const removed = line.kind === 'removed';
  const word = added ? styles.addedWord : removed ? styles.removedWord : null;
  return (
    <View style={[styles.line, added ? styles.added : removed ? styles.removed : null]}>
      <Text style={styles.number}>{(added ? line.new : line.old) ?? ''}</Text>
      <Text style={[styles.mark, added ? styles.addedMark : removed ? styles.removedMark : null]}>
        {added ? '+' : removed ? '−' : ' '}
      </Text>
      <Text style={styles.text}>
        {segments(line.text, line.changed as [number, number][] | undefined).map((run, index) => (
          <Text key={index} style={run.changed ? word : null}>
            {run.text}
          </Text>
        ))}
      </Text>
    </View>
  );
}

/** The changed lines `change` shows. */
function countChanged(change: FileChange): number {
  let count = 0;
  for (const hunk of change.hunks) for (const line of hunk.lines) if (line.kind !== 'context') count++;
  return count;
}

const useStyles = makeStyles((theme) => ({
  diff: {
    backgroundColor: theme.code.background,
    borderRadius: radius.s,
    overflow: 'hidden',
    paddingVertical: space.xs,
  },
  lines: { minWidth: '100%' },
  line: { flexDirection: 'row', paddingRight: space.m },
  added: { backgroundColor: theme.diff.added },
  removed: { backgroundColor: theme.diff.removed },
  number: { ...type.code, width: 40, textAlign: 'right', color: theme.code.dim, paddingRight: space.s },
  mark: { ...type.code, width: 14, color: theme.code.dim },
  addedMark: { color: theme.diff.addedMark },
  removedMark: { color: theme.diff.removedMark },
  text: { ...type.code, color: theme.code.text },
  addedWord: { backgroundColor: theme.diff.addedWord },
  removedWord: { backgroundColor: theme.diff.removedWord },
  gap: { ...type.code, color: theme.code.dim, paddingLeft: 40 + space.s },
  cut: { ...type.caption, color: theme.code.dim, paddingHorizontal: space.m, paddingTop: space.xs },
}));
