// What agents write, Markdown, as the few kinds of blocks and inline text
// the app draws. Parsed with marked's lexer; pure, so tested in Node.

import { lexer, type Token, type Tokens } from 'marked';

/** Text within a block. */
export type Inline =
  | { type: 'text'; text: string }
  | { type: 'strong' | 'em' | 'del'; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'link'; href: string; children: Inline[] };

/** A block of a reply. */
export type Block =
  | { type: 'paragraph'; inlines: Inline[] }
  | { type: 'heading'; depth: number; inlines: Inline[] }
  | { type: 'list'; ordered: boolean; start: number; items: Block[][] }
  | { type: 'code'; lang: string; text: string }
  | { type: 'quote'; blocks: Block[] }
  | { type: 'table'; header: Inline[][]; rows: Inline[][][] }
  | { type: 'rule' };

/** The blocks of `markdown`. */
export function parseMarkdown(markdown: string): Block[] {
  return blocks(lexer(markdown));
}

function blocks(tokens: Token[]): Block[] {
  return tokens.flatMap((token): Block[] => {
    switch (token.type) {
      case 'paragraph':
        return [{ type: 'paragraph', inlines: inlines(token.tokens) }];
      case 'heading':
        return [{ type: 'heading', depth: token.depth, inlines: inlines(token.tokens) }];
      case 'list': {
        const list = token as Tokens.List;
        return [
          {
            type: 'list',
            ordered: list.ordered,
            start: typeof list.start === 'number' ? list.start : 1,
            items: list.items.map((item) => blocks(item.tokens)),
          },
        ];
      }
      case 'code':
        return [{ type: 'code', lang: token.lang ?? '', text: token.text }];
      case 'blockquote':
        return [{ type: 'quote', blocks: blocks(token.tokens ?? []) }];
      case 'table': {
        const table = token as Tokens.Table;
        return [
          {
            type: 'table',
            header: table.header.map((cell) => inlines(cell.tokens)),
            rows: table.rows.map((row) => row.map((cell) => inlines(cell.tokens))),
          },
        ];
      }
      case 'hr':
        return [{ type: 'rule' }];
      // A list item's text: inline, as a paragraph of its own.
      case 'text':
        return [
          { type: 'paragraph', inlines: token.tokens ? inlines(token.tokens) : [{ type: 'text', text: token.text }] },
        ];
      case 'html':
        return [{ type: 'paragraph', inlines: [{ type: 'text', text: token.text.trim() }] }];
      default:
        // Space between blocks, and what the app does not draw.
        return [];
    }
  });
}

function inlines(tokens: Token[] = []): Inline[] {
  return tokens.flatMap((token): Inline[] => {
    switch (token.type) {
      case 'strong':
      case 'em':
      case 'del':
        return [{ type: token.type, children: inlines(token.tokens) }];
      case 'codespan':
        return [{ type: 'code', text: token.text }];
      case 'link':
        return [{ type: 'link', href: token.href, children: inlines(token.tokens) }];
      case 'br':
        return [{ type: 'text', text: '\n' }];
      case 'text':
        // Text of a list item holds its own inline tokens.
        return token.tokens ? inlines(token.tokens) : [{ type: 'text', text: token.text }];
      case 'image':
        return [{ type: 'text', text: token.text || token.href }];
      default:
        // An escape, inline HTML: as written.
        return 'text' in token && typeof token.text === 'string' ? [{ type: 'text', text: token.text }] : [];
    }
  });
}

/** Whether a link may be opened: on the web or as mail, not in the app. */
export function openable(href: string): boolean {
  return /^(https?:|mailto:)/i.test(href);
}

/** How many characters `inlines` show, as text and as code, to size a table's column by. */
export function textLength(inlines: Inline[]): { text: number; code: number } {
  const length = { text: 0, code: 0 };
  for (const inline of inlines) {
    if (inline.type === 'text') length.text += inline.text.length;
    else if (inline.type === 'code') length.code += inline.text.length;
    else {
      const inner = textLength(inline.children);
      length.text += inner.text;
      length.code += inner.code;
    }
  }
  return length;
}
