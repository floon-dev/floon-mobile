import assert from 'node:assert/strict';
import { test } from 'node:test';

import { segments, totals } from './diff';

test('changed words are cut where floon marks them, in any script', () => {
  assert.deepEqual(segments('let a = 1;', [[8, 9]]), [
    { text: 'let a = ', changed: false },
    { text: '1', changed: true },
    { text: ';', changed: false },
  ]);
  // "ä" and "🙂" take more bytes than UTF-16 units.
  assert.deepEqual(segments('ä 🙂 x', [[3, 7]]), [
    { text: 'ä ', changed: false },
    { text: '🙂', changed: true },
    { text: ' x', changed: false },
  ]);
  assert.deepEqual(segments('same'), [{ text: 'same', changed: false }]);
  // Ranges past the end are kept to the text.
  assert.deepEqual(segments('ab', [[1, 9]]), [
    { text: 'a', changed: false },
    { text: 'b', changed: true },
  ]);
});

test('changes add up', () => {
  assert.deepEqual(totals([{ added: 2, removed: 1, hunks: [] }, null, { added: 3, removed: 0, hunks: [] }]), {
    added: 5,
    removed: 1,
  });
});
