import { Moon, Sun, BookOpen } from 'lucide-react';
import { Sheet } from '../../core/ui/Sheet';
import { useAuth } from '../../core/firebase/auth';
import { getScriptureRepository } from '../../core/scripture';
import type {
  FontSizeOption,
  LineSpacingOption,
  ReadingTheme,
  TranslationId,
} from '../../core/types/models';

interface AppearanceSheetProps {
  open: boolean;
  onClose: () => void;
}

const THEMES: { id: ReadingTheme; label: string; swatch: string; ring: string }[] = [
  { id: 'light', label: 'Light', swatch: '#FAF9F6', ring: '#D6D1C6' },
  { id: 'sepia', label: 'Sepia', swatch: '#F4EEE1', ring: '#CBBEA4' },
  { id: 'dark', label: 'Dark', swatch: '#121417', ring: '#373D49' },
];

const FONT_SIZES: { id: FontSizeOption; label: string; sampleClass: string }[] = [
  { id: 'sm', label: 'Small', sampleClass: 'text-xs' },
  { id: 'md', label: 'Medium', sampleClass: 'text-sm' },
  { id: 'lg', label: 'Large', sampleClass: 'text-base' },
  { id: 'xl', label: 'XL', sampleClass: 'text-lg' },
];

export function AppearanceSheet({ open, onClose }: AppearanceSheetProps) {
  const { preferences, updatePreferences } = useAuth();
  const translations = getScriptureRepository().getTranslations();
  const activeTranslation = translations.find((t) => t.id === preferences.defaultTranslationId);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Reading Appearance"
      subtitle="Personalize theme, typography, and public-domain translation"
    >
      <div className="space-y-6">
        {/* Theme */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-medium text-[var(--text-muted)]">Color Theme</h3>
          <div className="grid grid-cols-3 gap-2.5">
            {THEMES.map((t) => {
              const active = preferences.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void updatePreferences({ theme: t.id })}
                  className={`min-h-[48px] px-3 py-2.5 rounded-xl border flex items-center justify-center gap-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {t.id === 'light' && <Sun className="w-4 h-4 shrink-0" />}
                  {t.id === 'sepia' && <BookOpen className="w-4 h-4 shrink-0" />}
                  {t.id === 'dark' && <Moon className="w-4 h-4 shrink-0" />}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Font Size */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-medium text-[var(--text-muted)]">Text Size</h3>
          <div className="grid grid-cols-4 gap-2 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            {FONT_SIZES.map((size) => {
              const active = preferences.fontSize === size.id;
              return (
                <button
                  key={size.id}
                  type="button"
                  onClick={() => void updatePreferences({ fontSize: size.id })}
                  className={`min-h-[44px] rounded-lg font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className={size.sampleClass}>Aa</span>
                  <span className="block text-[11px] font-normal text-[var(--text-muted)]">
                    {size.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Line Spacing & Verse Numbers */}
        <section className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-[var(--text-muted)]">Line Spacing</h3>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              {(['normal', 'relaxed'] as LineSpacingOption[]).map((spacing) => {
                const active = preferences.lineSpacing === spacing;
                return (
                  <button
                    key={spacing}
                    type="button"
                    onClick={() => void updatePreferences({ lineSpacing: spacing })}
                    className={`min-h-[40px] px-2 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {spacing}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-medium text-[var(--text-muted)]">Verse Numbers</h3>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              {[
                { val: true, label: 'Show' },
                { val: false, label: 'Hide' },
              ].map((opt) => {
                const active = preferences.showVerseNumbers === opt.val;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => void updatePreferences({ showVerseNumbers: opt.val })}
                    className={`min-h-[40px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Accessibility: Dynamic Text Scale & High Contrast */}
        <section className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium text-[var(--text-muted)]">App Text Scale</h3>
              <span className="text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                {preferences.textScale ?? 100}%
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              {[90, 100, 115, 130].map((scale) => {
                const active = (preferences.textScale ?? 100) === scale;
                return (
                  <button
                    key={scale}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void updatePreferences({ textScale: scale })}
                    className={`min-h-[38px] rounded-lg text-xs font-medium tabular-nums transition-colors ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {scale}%
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--text-primary)]">High Contrast Mode</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Sharper text and border contrast across Light, Sepia, and Dark
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(preferences.highContrast)}
              aria-label="Toggle high contrast mode"
              onClick={() => void updatePreferences({ highContrast: !preferences.highContrast })}
              className={`min-h-[36px] px-3.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                preferences.highContrast
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              {preferences.highContrast ? 'On' : 'Off'}
            </button>
          </div>
        </section>

        {/* Public-Domain Translation */}
        <section className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
          <h3 className="text-xs font-medium text-[var(--text-muted)]">
            Translation (Public Domain &amp; Openly Licensed)
          </h3>
          <div className="space-y-2">
            {translations.map((tr) => {
              const active = preferences.defaultTranslationId === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() =>
                    void updatePreferences({ defaultTranslationId: tr.id as TranslationId })
                  }
                  className={`w-full min-h-[52px] px-4 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {tr.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {tr.abbreviation} · {tr.license}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[var(--accent)] shrink-0">
                    {active ? 'Active' : 'Select'}
                  </span>
                </button>
              );
            })}
          </div>
          {activeTranslation && (
            <p className="text-xs text-[var(--text-muted)] leading-relaxed pt-1">
              {activeTranslation.attribution}
            </p>
          )}
        </section>
      </div>
    </Sheet>
  );
}
