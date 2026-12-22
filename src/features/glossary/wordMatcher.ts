import { GLOSSARY_ENTRIES, type GlossaryEntry } from './glossaryData';

export type VerseSegment =
  | { type: 'text'; value: string }
  | { type: 'term'; value: string; entry: GlossaryEntry };

interface AliasIndex {
  aliasToEntry: Map<string, GlossaryEntry>;
  regex: RegExp;
}

let cachedIndex: AliasIndex | null = null;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getAliasIndex(): AliasIndex {
  if (cachedIndex) return cachedIndex;

  const aliasToEntry = new Map<string, GlossaryEntry>();
  const aliases: string[] = [];

  for (const entry of GLOSSARY_ENTRIES) {
    for (const rawAlias of entry.aliases) {
      const normalized = rawAlias.toLowerCase();
      if (!aliasToEntry.has(normalized)) {
        aliasToEntry.set(normalized, entry);
        aliases.push(normalized);
      }
    }
  }

  // Match longer phrases first (e.g. "kingdom of heaven" before "kingdom" or "heaven")
  aliases.sort((a, b) => b.length - a.length);

  const pattern = aliases
    .map((a) => escapeRegex(a).replace(/’/g, "['’]"))
    .join('|');

  // Word boundaries ensure we only match whole words/phrases, not partial substrings
  const regex = new RegExp(`\\b(${pattern})\\b`, 'gi');

  cachedIndex = { aliasToEntry, regex };
  return cachedIndex;
}

/**
 * Splits a verbatim verse text into plain segments and interactive glossary terms,
 * preserving every single character and punctuation mark untouched.
 */
export function tokenizeVerseWithGlossary(text: string): VerseSegment[] {
  const { aliasToEntry, regex } = getAliasIndex();
  const segments: VerseSegment[] = [];
  let lastIndex = 0;

  // Reset regex state
  regex.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const matchedText = match[0];
    const lookupKey = matchedText.toLowerCase().replace(/'/g, '’');
    const entry = aliasToEntry.get(lookupKey) ?? aliasToEntry.get(matchedText.toLowerCase());

    if (!entry) continue;

    if (start > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, start) });
    }
    segments.push({ type: 'term', value: matchedText, entry });
    lastIndex = start + matchedText.length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments;
}

/**
 * Returns unique glossary entries present in a single verse, in order of appearance.
 */
export function getVerseGlossaryEntries(text: string): GlossaryEntry[] {
  const segments = tokenizeVerseWithGlossary(text);
  const seen = new Set<string>();
  const results: GlossaryEntry[] = [];
  for (const seg of segments) {
    if (seg.type === 'term' && !seen.has(seg.entry.id)) {
      seen.add(seg.entry.id);
      results.push(seg.entry);
    }
  }
  return results;
}
