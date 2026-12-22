import React, { useMemo } from 'react';
import { parseRichBlocks, type InlineToken } from './richText';

interface RichTextViewerProps {
  content: string;
  compact?: boolean;
  className?: string;
}

function renderInlineTokens(tokens: InlineToken[], keyPrefix: string): React.ReactNode {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'text': {
        if (!token.text.includes('\n')) return token.text;
        const parts = token.text.split('\n');
        return (
          <React.Fragment key={key}>
            {parts.map((part, pIdx) => (
              <React.Fragment key={`${key}-p-${pIdx}`}>
                {pIdx > 0 && <br />}
                {part}
              </React.Fragment>
            ))}
          </React.Fragment>
        );
      }
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-[var(--text-primary)]">
            {renderInlineTokens(token.children, key)}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic">
            {renderInlineTokens(token.children, key)}
          </em>
        );
      case 'underline':
        return (
          <span key={key} className="underline underline-offset-2 decoration-[var(--border-strong)]">
            {renderInlineTokens(token.children, key)}
          </span>
        );
      case 'mark':
        return (
          <mark
            key={key}
            className="rounded-xs px-0.5 text-[var(--text-primary)]"
            style={{ backgroundColor: 'var(--hl-amber)' }}
          >
            {renderInlineTokens(token.children, key)}
          </mark>
        );
      case 'code':
        return (
          <code
            key={key}
            className="font-mono text-[0.9em] px-1 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-primary)]"
          >
            {token.text}
          </code>
        );
    }
  });
}

export function RichTextViewer({ content, compact = false, className = '' }: RichTextViewerProps) {
  const blocks = useMemo(() => parseRichBlocks(content), [content]);

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div
      className={`${compact ? 'space-y-2 text-xs' : 'space-y-2.5 text-sm'} text-[var(--text-secondary)] leading-relaxed ${className}`}
    >
      {blocks.map((block, idx) => {
        const key = `blk-${idx}`;
        switch (block.type) {
          case 'heading': {
            const sizeClass =
              block.level === 1
                ? compact
                  ? 'text-sm font-semibold'
                  : 'scripture-prose text-lg font-medium'
                : block.level === 2
                  ? compact
                    ? 'text-[13px] font-semibold'
                    : 'scripture-prose text-base font-medium'
                  : 'text-xs font-semibold';
            return (
              <h4 key={key} className={`${sizeClass} text-[var(--text-primary)] pt-0.5`}>
                {renderInlineTokens(block.tokens, key)}
              </h4>
            );
          }
          case 'paragraph':
            return <p key={key}>{renderInlineTokens(block.tokens, key)}</p>;
          case 'blockquote':
            return (
              <blockquote
                key={key}
                className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)]/70 border border-[var(--border-subtle)] scripture-prose italic text-[var(--text-primary)] space-y-1"
              >
                {block.lines.map((lineTokens, lIdx) => (
                  <p key={`${key}-q-${lIdx}`}>{renderInlineTokens(lineTokens, `${key}-q-${lIdx}`)}</p>
                ))}
              </blockquote>
            );
          case 'ul':
            return (
              <ul key={key} className="list-disc pl-5 space-y-1">
                {block.items.map((itemTokens, iIdx) => (
                  <li key={`${key}-ul-${iIdx}`}>
                    {renderInlineTokens(itemTokens, `${key}-ul-${iIdx}`)}
                  </li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={key} className="list-decimal pl-5 space-y-1 tabular-nums">
                {block.items.map((itemTokens, iIdx) => (
                  <li key={`${key}-ol-${iIdx}`}>
                    {renderInlineTokens(itemTokens, `${key}-ol-${iIdx}`)}
                  </li>
                ))}
              </ol>
            );
          case 'hr':
            return <hr key={key} className="border-t border-[var(--border-subtle)] my-2" />;
        }
      })}
    </div>
  );
}
