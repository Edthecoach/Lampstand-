import { useEffect, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  Newspaper,
  Presentation,
  Users,
} from 'lucide-react';
import type { GroupMembership, Sermon, TranslationId } from '../../core/types/models';
import { Sheet } from '../../core/ui/Sheet';
import { DiscussionGuideModal } from './DiscussionGuideModal';
import {
  buildSermonSlidePreview,
  exportBulletinInsertPdf,
  exportSermonManuscriptPdf,
  exportSermonSlidesPptx,
  type BulletinLayoutId,
  type SlidePreviewItem,
  type SlideThemeId,
} from './sermonExports';

interface SermonExportSheetProps {
  open: boolean;
  onClose: () => void;
  sermon: Sermon;
  translationId: TranslationId;
  groups?: GroupMembership[];
  onShareStudyToGroup?: (
    groupId: string,
    payload: {
      title: string;
      primaryText: Sermon['primaryText'];
      bigIdea: string;
      summary: string;
      discussionQuestions: string[];
    }
  ) => Promise<void>;
}

const SLIDE_THEME_OPTIONS: { id: SlideThemeId; label: string; swatch: string; text: string }[] = [
  { id: 'sanctuary-dark', label: 'Sanctuary Dark', swatch: '#16191D', text: '#F7F4ED' },
  { id: 'warm-ivory', label: 'Warm Ivory', swatch: '#FBF9F5', text: '#1C1917' },
  { id: 'sepia-parchment', label: 'Sepia Paper', swatch: '#F4ECD8', text: '#2A2118' },
];

export function SermonExportSheet({
  open,
  onClose,
  sermon,
  translationId,
  groups = [],
  onShareStudyToGroup,
}: SermonExportSheetProps) {
  const [largePrintPdf, setLargePrintPdf] = useState(true);
  const [includePulpitNotes, setIncludePulpitNotes] = useState(true);
  const [bulletinLayout, setBulletinLayout] = useState<BulletinLayoutId>('standard');
  const [slideTheme, setSlideTheme] = useState<SlideThemeId>('sanctuary-dark');
  const [slidePreviews, setSlidePreviews] = useState<SlidePreviewItem[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [lastExported, setLastExported] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void buildSermonSlidePreview(sermon, translationId).then((items) => {
      if (!cancelled) setSlidePreviews(items);
    });
    return () => {
      cancelled = true;
    };
  }, [open, sermon, translationId]);

  const runExport = async (key: string, fn: () => Promise<void>) => {
    setBusyKey(key);
    setLastExported(null);
    try {
      await fn();
      setLastExported(key);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Export Sermon">
      <div className="space-y-6 pb-4">
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          All exports pull Scripture verbatim from your selected public-domain translation (
          <span className="font-medium text-[var(--text-primary)]">{translationId}</span>) with
          attribution included. Private pulpit notes are automatically omitted from slides and
          bulletins.
        </p>

        {/* 1. PDF Manuscript */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <FileText className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  PDF Pulpit Manuscript
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Wide-margin manuscript with verbatim Scripture blocks, pacing timings, and
                  saved highlights.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[var(--text-secondary)]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={largePrintPdf}
                onChange={(e) => setLargePrintPdf(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Large pulpit print (14pt)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includePulpitNotes}
                onChange={(e) => setIncludePulpitNotes(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Include delivery notes</span>
            </label>
          </div>

          <button
            type="button"
            disabled={busyKey !== null}
            onClick={() =>
              void runExport('pdf', () =>
                exportSermonManuscriptPdf(sermon, translationId, {
                  largePrint: largePrintPdf,
                  includePulpitNotes,
                })
              )
            }
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-foreground)] text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {lastExported === 'pdf' ? (
              <Check className="w-4 h-4" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>
              {busyKey === 'pdf'
                ? 'Preparing PDF…'
                : lastExported === 'pdf'
                  ? 'Manuscript PDF downloaded'
                  : 'Download Manuscript PDF'}
            </span>
          </button>
        </section>

        {/* 2. Bulletin Insert */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
          <div className="flex items-start gap-3">
            <Newspaper className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Church Bulletin Insert (PDF)
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Congregation-ready outline with primary Scripture, Big Idea, note-taking lines, and
                weekly reflection.
              </p>
            </div>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            role="group"
            aria-label="Bulletin layout"
          >
            {(
              [
                { id: 'standard', label: 'Full Page' },
                { id: 'half-sheet', label: '2-Up Half-Sheet' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBulletinLayout(opt.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  bulletinLayout === opt.id
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div>
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() =>
                void runExport('bulletin', () =>
                  exportBulletinInsertPdf(sermon, translationId, bulletinLayout)
                )
              }
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {lastExported === 'bulletin' ? (
                <Check className="w-4 h-4 text-[var(--accent)]" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {busyKey === 'bulletin'
                  ? 'Preparing bulletin…'
                  : lastExported === 'bulletin'
                    ? 'Bulletin insert downloaded'
                    : 'Download Bulletin Insert PDF'}
              </span>
            </button>
          </div>
        </section>

        {/* 3. Slide Deck (PPTX / Google Slides) */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
          <div className="flex items-start gap-3">
            <Presentation className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Slide Deck (.pptx · PowerPoint &amp; Google Slides)
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Widescreen 16:9 presentation with title, auto-chunked Scripture readings, main
                points, and application. Upload the .pptx directly to Google Slides, PowerPoint,
                Keynote, or ProPresenter.
              </p>
            </div>
          </div>

          {/* Slide Theme Selector */}
          <div className="flex flex-wrap items-center gap-2">
            {SLIDE_THEME_OPTIONS.map((opt) => {
              const active = slideTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSlideTheme(opt.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded border border-black/15 shrink-0"
                    style={{ backgroundColor: opt.swatch }}
                    aria-hidden="true"
                  />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Compact Slide Deck Preview */}
          {slidePreviews.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                {slidePreviews.length} slides ready
              </p>
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {slidePreviews.map((sl) => {
                  const opt =
                    SLIDE_THEME_OPTIONS.find((t) => t.id === slideTheme) ?? SLIDE_THEME_OPTIONS[0];
                  return (
                    <div
                      key={sl.number}
                      className="w-44 shrink-0 aspect-video rounded-lg border border-[var(--border-subtle)] p-2.5 flex flex-col justify-between overflow-hidden"
                      style={{ backgroundColor: opt.swatch, color: opt.text }}
                    >
                      <div className="min-w-0">
                        <p className="text-[9px] opacity-70 truncate">
                          {sl.number}. {sl.kicker}
                        </p>
                        <p className="scripture-prose text-[11px] font-semibold leading-snug line-clamp-2 mt-0.5">
                          {sl.title}
                        </p>
                      </div>
                      {sl.body && (
                        <p className="text-[9px] opacity-80 line-clamp-2 leading-snug">{sl.body}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={busyKey !== null}
            onClick={() =>
              void runExport('pptx', () => exportSermonSlidesPptx(sermon, translationId, slideTheme))
            }
            className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {lastExported === 'pptx' ? (
              <Check className="w-4 h-4 text-[var(--accent)]" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>
              {busyKey === 'pptx'
                ? 'Building .pptx deck…'
                : lastExported === 'pptx'
                  ? 'Slide deck (.pptx) downloaded'
                  : 'Download Slide Deck (.pptx)'}
            </span>
          </button>
        </section>

        {/* 4. Small-Group Discussion Guide */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3">
          <div className="flex items-start gap-3">
            <Users className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Small-Group Discussion Guide
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Turn this sermon into a 1-page leader handout with icebreaker, observation,
                interpretation, application, and prayer prompts—with optional Gemini refinement,
                PDF export, or direct sharing to your Small Group.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent)] text-[var(--text-primary)] text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-[var(--accent)]" />
            <span>Open Discussion Guide Builder</span>
          </button>
        </section>
      </div>

      <DiscussionGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        sermon={sermon}
        translationId={translationId}
        groups={groups}
        onShareToGroup={onShareStudyToGroup}
      />
    </Sheet>
  );
}
