// An agent's reply, its Markdown drawn: paragraphs, headings, lists, code,
// quotes and tables, in the app's type and colors. Parsed once per text; a
// long one shows as plain text first, and drawn once the app is idle.

import { memo, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
// From gesture-handler: the side panel opens with a sideways swipe anywhere, and
// only a gesture-handler ScrollView scrolls sideways before it.
import { ScrollView } from 'react-native-gesture-handler';

import { useCopy } from '@/ui/kit/copy';
import { CheckIcon, CopyIcon } from '@/ui/kit/icons';
import { makeStyles } from '@/ui/kit/styles';
import { PRESSED_OPACITY, radius, space, type, useTheme } from '@/ui/kit/theme';

import { type Block, type Inline, openable, parseMarkdown, textLength } from './markdown';

export const MarkdownView = memo(function MarkdownView({ text }: { text: string }) {
  const styles = useStyles();
  const parsed = useBlocks(text);
  if (!parsed) {
    return (
      <Text style={styles.text} selectable>
        {text}
      </Text>
    );
  }
  return (
    <View style={styles.blocks}>
      {parsed.map((block, index) => (
        <BlockView key={index} block={block} />
      ))}
    </View>
  );
});

/**
 * Replies longer than this, in characters, show as plain text first and
 * are parsed once the app is idle: parsing tens of kilobytes holds up
 * scrolling and typing for a moment.
 */
const PARSE_LATER = 4000;

/** Long replies parsed lately, kept so that scrolling back to them does not parse them again. */
const parsedLately = new Map<string, Block[]>();
const KEEP_PARSED = 200;

function parseKept(text: string): Block[] {
  const kept = parsedLately.get(text);
  parsedLately.delete(text);
  const blocks = kept ?? parseMarkdown(text);
  parsedLately.set(text, blocks);
  if (parsedLately.size > KEEP_PARSED) parsedLately.delete(parsedLately.keys().next().value as string);
  return blocks;
}

/**
 * Parses the long ones of `texts`, nearest first, one at a time while the app is idle:
 * a reply parsed before its row shows has its height from the start, and does not
 * move the list when it changes from plain text to Markdown. Returns what stops it.
 */
export function parseAhead(texts: string[]): () => void {
  const waiting = texts.filter((text) => text.length > PARSE_LATER && !parsedLately.has(text)).slice(0, KEEP_PARSED);
  let idle: number | undefined;
  const next = () => {
    const text = waiting.shift();
    if (text === undefined) return;
    idle = requestIdleCallback(() => {
      parseKept(text);
      next();
    });
  };
  next();
  return () => {
    if (idle !== undefined) cancelIdleCallback(idle);
  };
}

/** The blocks of `text`; `undefined` while a long one waits to be parsed. */
function useBlocks(text: string): Block[] | undefined {
  const now = text.length <= PARSE_LATER || parsedLately.has(text);
  const immediate = useMemo(() => (now ? parseKept(text) : undefined), [text, now]);
  // Rows are used again for other replies: what was parsed is kept with its text.
  const [later, setLater] = useState<{ text: string; blocks: Block[] }>();
  useEffect(() => {
    if (now) return;
    const idle = requestIdleCallback(() => setLater({ text, blocks: parseKept(text) }));
    return () => cancelIdleCallback(idle);
  }, [text, now]);
  return immediate ?? (later?.text === text ? later.blocks : undefined);
}

function BlockView({ block }: { block: Block }) {
  const styles = useStyles();
  switch (block.type) {
    case 'paragraph':
      return (
        <Text style={styles.text} selectable>
          <Inlines inlines={block.inlines} />
        </Text>
      );
    case 'heading':
      return (
        <Text style={[styles.text, block.depth <= 2 ? styles.heading : styles.subheading]} selectable>
          <Inlines inlines={block.inlines} />
        </Text>
      );
    case 'list':
      return (
        <View style={styles.list}>
          {block.items.map((item, index) => (
            <View key={index} style={styles.item}>
              <Text style={[styles.text, styles.marker]}>{block.ordered ? `${block.start + index}.` : '•'}</Text>
              <View style={styles.itemBody}>
                {item.map((inner, at) => (
                  <BlockView key={at} block={inner} />
                ))}
              </View>
            </View>
          ))}
        </View>
      );
    case 'code':
      return <CodeBlock lang={block.lang} text={block.text} />;
    case 'quote':
      return (
        <View style={styles.quote}>
          {block.blocks.map((inner, index) => (
            <BlockView key={index} block={inner} />
          ))}
        </View>
      );
    case 'table':
      return <Table header={block.header} rows={block.rows} />;
    case 'rule':
      return <View style={styles.rule} />;
  }
}

/** About how wide a character is, in the cells' text and in their code. */
const CHAR = 7.8;
const CODE_CHAR = 8.2;

/**
 * A table: its columns as wide as their longest cell, within bounds, so
 * that every row lines up; wider than the screen, it scrolls sideways.
 * The widths are estimated from the text, not measured: no second layout.
 */
function Table({ header, rows }: { header: Inline[][]; rows: Inline[][][] }) {
  const styles = useStyles();
  const widths = useMemo(
    () =>
      header.map((_, column) => {
        const widest = Math.max(
          ...[header, ...rows].map((row) => {
            const length = textLength(row[column] ?? []);
            return length.text * CHAR + length.code * CODE_CHAR;
          }),
        );
        return Math.min(CELL * 3, Math.max(CELL, Math.ceil(widest) + space.m * 2));
      }),
    [header, rows],
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.table}>
      <View>
        {[header, ...rows].map((row, index) => (
          <View key={index} style={[styles.row, index === 0 ? styles.headerRow : styles.bodyRow]}>
            {widths.map((width, at) => (
              <Text key={at} style={[styles.cell, index === 0 ? styles.headerCell : null, { width }]} selectable>
                <Inlines inlines={row[at] ?? []} />
              </Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** Inline text, nested in the block's own `Text`. */
function Inlines({ inlines }: { inlines: Inline[] }) {
  const styles = useStyles();
  return inlines.map((inline, index) => {
    switch (inline.type) {
      case 'text':
        return inline.text;
      case 'strong':
        return (
          <Text key={index} style={styles.strong}>
            <Inlines inlines={inline.children} />
          </Text>
        );
      case 'em':
        return (
          <Text key={index} style={styles.em}>
            <Inlines inlines={inline.children} />
          </Text>
        );
      case 'del':
        return (
          <Text key={index} style={styles.del}>
            <Inlines inlines={inline.children} />
          </Text>
        );
      case 'code':
        // Hair spaces widen the shade a little, as padding would.
        return (
          <Text key={index} style={styles.code}>
            {`\u200A${inline.text}\u200A`}
          </Text>
        );
      case 'link':
        return (
          <Text
            key={index}
            style={styles.link}
            accessibilityRole="link"
            onPress={openable(inline.href) ? () => void Linking.openURL(inline.href) : undefined}
          >
            <Inlines inlines={inline.children} />
          </Text>
        );
    }
  });
}

/** Table cells are as wide as this at least, so short columns line up. */
const CELL = 96;

/** A block of code, with its language and a button to copy it, as chat apps show one. */
function CodeBlock({ lang, text }: { lang: string; text: string }) {
  const styles = useStyles();
  const theme = useTheme();
  const [copied, copy] = useCopy();
  return (
    <View style={styles.codeBlock}>
      <View style={styles.codeBar}>
        <Text style={styles.codeLang} numberOfLines={1}>
          {lang}
        </Text>
        <Pressable
          onPress={() => void copy(text)}
          accessibilityRole="button"
          accessibilityLabel={copied ? 'Copied' : 'Copy the code'}
          hitSlop={10}
          style={({ pressed }) => [styles.codeCopy, pressed ? styles.pressed : null]}
        >
          {copied ? (
            <CheckIcon color={theme.diff.addedMark} size={15} />
          ) : (
            <CopyIcon color={theme.code.dim} size={15} />
          )}
          <Text style={styles.codeCopyText}>{copied ? 'Copied' : 'Copy'}</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.codeContent}>
        <Text style={styles.codeText} selectable>
          {text}
        </Text>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  blocks: { gap: space.s + 2 },
  // Longer than the body's: replies are read at length.
  text: { ...type.body, lineHeight: 24, color: theme.text },
  heading: type.replyHeading,
  subheading: { ...type.title, lineHeight: 23 },
  strong: { fontWeight: '700' },
  em: { fontStyle: 'italic' },
  del: { textDecorationLine: 'line-through' },
  // Its own shade, a little smaller than the words around it. A span of the text, not a box:
  // it stays on the line and in a selection on both platforms.
  code: { fontFamily: type.code.fontFamily, fontSize: 13.5, backgroundColor: theme.codeSpan, color: theme.text },
  link: { color: theme.primaryInk, textDecorationLine: 'underline' },
  // Items apart as paragraphs are: they are often paragraphs.
  list: { gap: space.s + 2 },
  item: { flexDirection: 'row', gap: space.s },
  marker: { minWidth: 14, color: theme.secondary },
  itemBody: { flex: 1, gap: space.xs + 2 },
  codeBlock: {
    backgroundColor: theme.code.background,
    borderRadius: radius.s,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.code.border,
  },
  codeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    paddingLeft: space.m,
    paddingRight: space.s,
    paddingVertical: space.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.code.border,
  },
  codeLang: { ...type.caption, color: theme.code.dim, flexShrink: 1 },
  codeCopy: { flexDirection: 'row', alignItems: 'center', gap: space.xs, padding: space.xs, borderRadius: radius.s },
  codeCopyText: { ...type.caption, color: theme.code.dim },
  pressed: { opacity: PRESSED_OPACITY },
  codeContent: { paddingHorizontal: space.m, paddingVertical: space.s + 2 },
  codeText: { ...type.code, color: theme.code.text },
  quote: { borderLeftWidth: 3, borderLeftColor: theme.separator, paddingLeft: space.m, gap: space.s },
  // Apart from the text around it, as a figure is.
  table: {
    marginVertical: space.s,
    borderRadius: radius.m,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.separator,
    backgroundColor: theme.surface,
  },
  row: { flexDirection: 'row' },
  headerRow: { backgroundColor: theme.raised },
  bodyRow: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.separator },
  cell: {
    ...type.callout,
    lineHeight: 21,
    color: theme.text,
    paddingVertical: space.s + 2,
    paddingHorizontal: space.m,
  },
  // Smaller and quieter than the cells, as the lists' headings are.
  headerCell: { ...type.footnote, fontWeight: '600', color: theme.secondary, paddingVertical: space.s },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: theme.separator, marginVertical: space.s },
}));
