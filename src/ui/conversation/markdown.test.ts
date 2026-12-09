/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openable, parseMarkdown, textLength } from './markdown';

test('paragraphs keep their emphasis, code and links', () => {
  assert.deepEqual(parseMarkdown('In **Aachen** it is `0 °C`, see [DWD](https://www.dwd.de).'), [
    {
      type: 'paragraph',
      inlines: [
        { type: 'text', text: 'In ' },
        { type: 'strong', children: [{ type: 'text', text: 'Aachen' }] },
        { type: 'text', text: ' it is ' },
        { type: 'code', text: '0 °C' },
        { type: 'text', text: ', see ' },
        { type: 'link', href: 'https://www.dwd.de', children: [{ type: 'text', text: 'DWD' }] },
        { type: 'text', text: '.' },
      ],
    },
  ]);
});

test('lists hold their items, emphasis included', () => {
  const [list] = parseMarkdown('- **Schema copy:** regenerate\n- second');
  assert.equal(list.type, 'list');
  if (list.type !== 'list') return;
  assert.equal(list.ordered, false);
  assert.deepEqual(list.items[0], [
    {
      type: 'paragraph',
      inlines: [
        { type: 'strong', children: [{ type: 'text', text: 'Schema copy:' }] },
        { type: 'text', text: ' regenerate' },
      ],
    },
  ]);
  const [ordered] = parseMarkdown('3. three\n4. four');
  assert.deepEqual(ordered.type === 'list' && [ordered.ordered, ordered.start, ordered.items.length], [true, 3, 2]);
});

test('code, quotes, tables, headings and rules are blocks', () => {
  const types = parseMarkdown(
    '# Title\n\n```ts\nconst a = 1\n```\n\n> quoted\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n---',
  ).map((block) => block.type);
  assert.deepEqual(types, ['heading', 'code', 'quote', 'table', 'rule']);
  const [, code] = parseMarkdown('x\n\n```ts\nconst a = 1\n```');
  assert.deepEqual(code, { type: 'code', lang: 'ts', text: 'const a = 1' });
});

test('only web and mail links open', () => {
  assert.ok(openable('https://floon.dev'));
  assert.ok(openable('mailto:hi@example.com'));
  assert.ok(!openable('javascript:alert(1)'));
  assert.ok(!openable('file:///etc/passwd'));
});

test('a cell counts its text and its code apart, emphasis included', () => {
  const [table] = parseMarkdown('| Crate | Role |\n| - | - |\n| `engine`, **`model`** | Core *logic* |\n');
  assert.ok(table.type === 'table');
  assert.deepEqual(textLength(table.rows[0][0]), { text: 2, code: 11 });
  assert.deepEqual(textLength(table.rows[0][1]), { text: 10, code: 0 });
});
