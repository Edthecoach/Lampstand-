import React, { useRef, useState } from 'react';
import {
  Bold,
  Eye,
  Heading2,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  PenLine,
  Quote,
  Underline,
} from 'lucide-react';
import { applyRichFormat, type FormatAction } from './richText';
import { RichTextViewer } from './RichTextViewer';

interface RichTextEditorProps {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  compact?: boolean;
}

const TOOLBAR_ITEMS: {
  action: FormatAction;
  label: string;
  shortcut?: string;
  icon: typeof Bold;
}[] = [
  { action: 'heading', label: 'Heading', icon: Heading2 },
  { action: 'bold', label: 'Bold', shortcut: '⌘B', icon: Bold },
  { action: 'italic', label: 'Italic', shortcut: '⌘I', icon: Italic },
  { action: 'underline', label: 'Underline', shortcut: '⌘U', icon: Underline },
  { action: 'mark', label: 'Highlight phrase', icon: Highlighter },
  { action: 'quote', label: 'Quotation', icon: Quote },
  { action: 'bullet', label: 'Bullet list', icon: List },
  { action: 'numbered', label: 'Numbered list', icon: ListOrdered },
];

export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder = 'Write observations, cross-references, questions, or personal reflections...',
  rows = 6,
  maxLength = 16000,
  compact = false,
}: RichTextEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [tab, setTab] = useState<'write' | 'preview'>('write');

  const runFormat = (action: FormatAction) => {
    setTab('write');
    const el = textareaRef.current;
    const start = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;
    const { nextValue, nextStart, nextEnd } = applyRichFormat(value, start, end, action);
    onChange(nextValue.slice(0, maxLength));

    window.requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (!target) return;
      target.focus();
      target.setSelectionRange(nextStart, nextEnd);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.metaKey || e.ctrlKey) {
      const k = e.key.toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        runFormat('bold');
      } else if (k === 'i') {
        e.preventDefault();
        runFormat('italic');
      } else if (k === 'u') {
        e.preventDefault();
        runFormat('underline');
      }
      return;
    }

    // Auto-continue bullet & numbered lists on Enter
    if (e.key === 'Enter' && !e.shiftKey) {
      const el = e.currentTarget;
      const pos = el.selectionStart;
      if (pos !== el.selectionEnd) return;
      const lineStart = value.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
      const currentLine = value.slice(lineStart, pos);

      const bulletMatch = currentLine.match(/^([-*]\s+)(.*)$/);
      if (bulletMatch) {
        e.preventDefault();
        if (!bulletMatch[2].trim()) {
          const nextValue = value.slice(0, lineStart) + value.slice(pos);
          onChange(nextValue);
          window.requestAnimationFrame(() => el.setSelectionRange(lineStart, lineStart));
          return;
        }
        const insertion = `\n${bulletMatch[1]}`;
        const nextValue = value.slice(0, pos) + insertion + value.slice(pos);
        onChange(nextValue.slice(0, maxLength));
        const nextPos = pos + insertion.length;
        window.requestAnimationFrame(() => el.setSelectionRange(nextPos, nextPos));
        return;
      }

      const numMatch = currentLine.match(/^(\d+)\.\s+(.*)$/);
      if (numMatch) {
        e.preventDefault();
        if (!numMatch[2].trim()) {
          const nextValue = value.slice(0, lineStart) + value.slice(pos);
          onChange(nextValue);
          window.requestAnimationFrame(() => el.setSelectionRange(lineStart, lineStart));
          return;
        }
        const nextNum = Number(numMatch[1]) + 1;
        const insertion = `\n${nextNum}. `;
        const nextValue = value.slice(0, pos) + insertion + value.slice(pos);
        onChange(nextValue.slice(0, maxLength));
        const nextPos = pos + insertion.length;
        window.requestAnimationFrame(() => el.setSelectionRange(nextPos, nextPos));
      }
    }
  };

  return (
    <div className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-hidden focus-within:border-[var(--accent)] transition-colors">
      {/* Formatting Toolbar + Write/Preview Switch */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-2 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex items-center gap-0.5 flex-wrap" role="toolbar" aria-label="Text formatting">
          {TOOLBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.action}
                type="button"
                onClick={() => runFormat(item.action)}
                title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
                aria-label={item.label}
                className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        <div
          className="inline-flex items-center p-0.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'write'}
            onClick={() => setTab('write')}
            className={`min-h-[28px] px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
              tab === 'write'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <PenLine className="w-3 h-3" />
            <span>Write</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'preview'}
            onClick={() => setTab('preview')}
            className={`min-h-[28px] px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
              tab === 'preview'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {/* Editor or Live Rich Preview */}
      {tab === 'write' ? (
        <textarea
          ref={textareaRef}
          id={id}
          rows={rows}
          maxLength={maxLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full px-3.5 py-2.5 bg-transparent ${
            compact ? 'text-xs' : 'text-sm'
          } text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none resize-y leading-relaxed`}
        />
      ) : (
        <div
          className={`px-3.5 py-3 min-h-[120px] max-h-[300px] overflow-y-auto bg-[var(--bg-surface)]/50`}
        >
          {value.trim() ? (
            <RichTextViewer content={value} compact={compact} />
          ) : (
            <p className="text-xs text-[var(--text-muted)] italic">
              Nothing to preview yet. Switch to Write to compose your note.
            </p>
          )}
        </div>
      )}

      {/* Subtle footer helper */}
      <div className="px-3 py-1.5 border-t border-[var(--border-subtle)]/70 flex items-center justify-between text-[11px] text-[var(--text-muted)] bg-[var(--bg-surface)]/60">
        <span>Supports headings, bold, italic, quotes, highlights, and lists</span>
        <span className="tabular-nums">
          {value.length.toLocaleString()} / {maxLength.toLocaleString()}
        </span>
      </div>
    </div>
  );
}
