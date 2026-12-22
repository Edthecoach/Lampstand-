/**
 * Safe, pure TypeScript rich-text Markdown parser and formatting helpers.
 * Parses structured Markdown into an AST rendered via React elements (zero raw HTML / zero XSS).
 */

export type InlineToken =
  | { type: 'text'; text: string }
  | { type: 'bold'; children: InlineToken[] }
  | { type: 'italic'; children: InlineToken[] }
  | { type: 'underline'; children: InlineToken[] }
  | { type: 'mark'; children: InlineToken[] }
  | { type: 'code'; text: string };

export type RichBlock =
  | { type: 'heading'; level: 1 | 2 | 3; tokens: InlineToken[] }
  | { type: 'paragraph'; tokens: InlineToken[] }
  | { type: 'blockquote'; lines: InlineToken[][] }
  | { type: 'ul'; items: InlineToken[][] }
  | { type: 'ol'; items: InlineToken[][] }
  | { type: 'hr' };

export function parseInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let i = 0;

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === 'text') {
      prev.text += chunk;
    } else {
      tokens.push({ type: 'text', text: chunk });
    }
  };

  while (i < text.length) {
    // Inline code `...`
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i + 1) {
        tokens.push({ type: 'code', text: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Highlight ==...==
    if (text.startsWith('==', i)) {
      const end = text.indexOf('==', i + 2);
      if (end > i + 2) {
        tokens.push({ type: 'mark', children: parseInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    // Bold **...**
    if (text.startsWith('**', i)) {
      const end = text.indexOf('**', i + 2);
      if (end > i + 2) {
        tokens.push({ type: 'bold', children: parseInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    // Underline __...__
    if (text.startsWith('__', i)) {
      const end = text.indexOf('__', i + 2);
      if (end > i + 2) {
        tokens.push({ type: 'underline', children: parseInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    // Italic *...* (not **)
    if (text[i] === '*' && text[i + 1] !== '*') {
      const end = text.indexOf('*', i + 1);
      if (end > i + 1) {
        tokens.push({ type: 'italic', children: parseInline(text.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }

    pushText(text[i]);
    i += 1;
  }

  return tokens;
}

export function parseRichBlocks(source: string): RichBlock[] {
  const normalized = source.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const blocks: RichBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(3, headingMatch[1].length) as 1 | 2 | 3;
      blocks.push({ type: 'heading', level, tokens: parseInline(headingMatch[2].trim()) });
      i += 1;
      continue;
    }

    // Blockquote (> ...)
    if (/^>\s?/.test(trimmed)) {
      const quoteLines: InlineToken[][] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        const content = lines[i].trim().replace(/^>\s?/, '');
        quoteLines.push(parseInline(content));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered list (- or * followed by space)
    if (/^[-*]\s+/.test(trimmed)) {
      const items: InlineToken[][] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(parseInline(lines[i].trim().replace(/^[-*]\s+/, '')));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list (1. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: InlineToken[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(parseInline(lines[i].trim().replace(/^\d+\.\s+/, '')));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (coalesce adjacent plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !/^>\s?/.test(lines[i].trim()) &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: 'paragraph', tokens: parseInline(paraLines.join('\n')) });
  }

  return blocks;
}

/**
 * Strips rich-text syntax for clean full-text search and plain previews.
 */
export function stripRichTextSyntax(source: string): string {
  return source
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*]\s+/gm, '• ')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/==(.+?)==/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .trim();
}

export type FormatAction =
  | 'heading'
  | 'bold'
  | 'italic'
  | 'underline'
  | 'mark'
  | 'quote'
  | 'bullet'
  | 'numbered';

/**
 * Applies a rich-text formatting command to a textarea value and selection range,
 * returning the updated text and next caret/selection range.
 */
export function applyRichFormat(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  action: FormatAction
): { nextValue: string; nextStart: number; nextEnd: number } {
  const before = value.slice(0, selectionStart);
  const selected = value.slice(selectionStart, selectionEnd);
  const after = value.slice(selectionEnd);

  const wrapInline = (prefix: string, suffix: string, placeholder: string) => {
    // Toggle off if already wrapped
    if (before.endsWith(prefix) && after.startsWith(suffix)) {
      const nextValue =
        before.slice(0, before.length - prefix.length) +
        selected +
        after.slice(suffix.length);
      return {
        nextValue,
        nextStart: selectionStart - prefix.length,
        nextEnd: selectionEnd - prefix.length,
      };
    }
    const content = selected || placeholder;
    const nextValue = `${before}${prefix}${content}${suffix}${after}`;
    return {
      nextValue,
      nextStart: selectionStart + prefix.length,
      nextEnd: selectionStart + prefix.length + content.length,
    };
  };

  const prefixLines = (prefixBuilder: (index: number) => string, fallbackText: string) => {
    const lineStart = value.lastIndexOf('\n', Math.max(0, selectionStart - 1)) + 1;
    const lineEndIdx = value.indexOf('\n', selectionEnd);
    const blockEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
    const target = value.slice(lineStart, blockEnd) || fallbackText;
    const lines = target.split('\n');
    const transformed = lines
      .map((line, idx) => {
        const cleaned = line.replace(/^(#{1,3}\s+|>\s?|[-*]\s+|\d+\.\s+)/, '');
        return `${prefixBuilder(idx)}${cleaned}`;
      })
      .join('\n');
    const nextValue = value.slice(0, lineStart) + transformed + value.slice(blockEnd);
    return {
      nextValue,
      nextStart: lineStart,
      nextEnd: lineStart + transformed.length,
    };
  };

  switch (action) {
    case 'bold':
      return wrapInline('**', '**', 'bold text');
    case 'italic':
      return wrapInline('*', '*', 'italic text');
    case 'underline':
      return wrapInline('__', '__', 'underlined text');
    case 'mark':
      return wrapInline('==', '==', 'key phrase');
    case 'heading':
      return prefixLines(() => '## ', 'Heading');
    case 'quote':
      return prefixLines(() => '> ', 'Quotation or insight');
    case 'bullet':
      return prefixLines(() => '- ', 'List item');
    case 'numbered':
      return prefixLines((idx) => `${idx + 1}. `, 'List item');
  }
}
