import type { BibleBook } from '../../types/models';

export interface CanonBookSpec {
  id: string;
  name: string;
  shortName: string;
  testament: 'OT' | 'NT';
  order: number;
  chapterCount: number;
  aliases: string[];
}

export const CANONICAL_BOOK_SPECS: CanonBookSpec[] = [
  // Old Testament (39 books)
  { id: 'GEN', name: 'Genesis', shortName: 'Gen', testament: 'OT', order: 1, chapterCount: 50, aliases: ['gen', 'ge', 'gn', 'genesis'] },
  { id: 'EXO', name: 'Exodus', shortName: 'Exod', testament: 'OT', order: 2, chapterCount: 40, aliases: ['exo', 'ex', 'exod', 'exodus'] },
  { id: 'LEV', name: 'Leviticus', shortName: 'Lev', testament: 'OT', order: 3, chapterCount: 27, aliases: ['lev', 'le', 'lv', 'leviticus'] },
  { id: 'NUM', name: 'Numbers', shortName: 'Num', testament: 'OT', order: 4, chapterCount: 36, aliases: ['num', 'nu', 'nm', 'nb', 'numbers'] },
  { id: 'DEU', name: 'Deuteronomy', shortName: 'Deut', testament: 'OT', order: 5, chapterCount: 34, aliases: ['deu', 'dt', 'deut', 'deuteronomy'] },
  { id: 'JOS', name: 'Joshua', shortName: 'Josh', testament: 'OT', order: 6, chapterCount: 24, aliases: ['jos', 'josh', 'joshua'] },
  { id: 'JDG', name: 'Judges', shortName: 'Judg', testament: 'OT', order: 7, chapterCount: 21, aliases: ['jdg', 'judg', 'jg', 'judges'] },
  { id: 'RUT', name: 'Ruth', shortName: 'Ruth', testament: 'OT', order: 8, chapterCount: 4, aliases: ['rut', 'ru', 'ruth'] },
  { id: '1SA', name: '1 Samuel', shortName: '1 Sam', testament: 'OT', order: 9, chapterCount: 31, aliases: ['1sa', '1sam', '1 sam', '1 samuel', 'first samuel'] },
  { id: '2SA', name: '2 Samuel', shortName: '2 Sam', testament: 'OT', order: 10, chapterCount: 24, aliases: ['2sa', '2sam', '2 sam', '2 samuel', 'second samuel'] },
  { id: '1KI', name: '1 Kings', shortName: '1 Kgs', testament: 'OT', order: 11, chapterCount: 22, aliases: ['1ki', '1kgs', '1 kgs', '1 kings', '1king', '1 king', 'first kings'] },
  { id: '2KI', name: '2 Kings', shortName: '2 Kgs', testament: 'OT', order: 12, chapterCount: 25, aliases: ['2ki', '2kgs', '2 kgs', '2 kings', '2king', '2 king', 'second kings'] },
  { id: '1CH', name: '1 Chronicles', shortName: '1 Chr', testament: 'OT', order: 13, chapterCount: 29, aliases: ['1ch', '1chr', '1 chr', '1 chron', '1 chronicles', 'first chronicles'] },
  { id: '2CH', name: '2 Chronicles', shortName: '2 Chr', testament: 'OT', order: 14, chapterCount: 36, aliases: ['2ch', '2chr', '2 chr', '2 chron', '2 chronicles', 'second chronicles'] },
  { id: 'EZR', name: 'Ezra', shortName: 'Ezra', testament: 'OT', order: 15, chapterCount: 10, aliases: ['ezr', 'ezra'] },
  { id: 'NEH', name: 'Nehemiah', shortName: 'Neh', testament: 'OT', order: 16, chapterCount: 13, aliases: ['neh', 'ne', 'nehemiah'] },
  { id: 'EST', name: 'Esther', shortName: 'Esth', testament: 'OT', order: 17, chapterCount: 10, aliases: ['est', 'esth', 'esther'] },
  { id: 'JOB', name: 'Job', shortName: 'Job', testament: 'OT', order: 18, chapterCount: 42, aliases: ['job', 'jb'] },
  { id: 'PSA', name: 'Psalms', shortName: 'Ps', testament: 'OT', order: 19, chapterCount: 150, aliases: ['psa', 'ps', 'psalm', 'psalms', 'pss'] },
  { id: 'PRO', name: 'Proverbs', shortName: 'Prov', testament: 'OT', order: 20, chapterCount: 31, aliases: ['pro', 'prov', 'pr', 'prv', 'proverbs'] },
  { id: 'ECC', name: 'Ecclesiastes', shortName: 'Eccl', testament: 'OT', order: 21, chapterCount: 12, aliases: ['ecc', 'eccl', 'eccles', 'ecclesiastes', 'qoh'] },
  { id: 'SNG', name: 'Song of Solomon', shortName: 'Song', testament: 'OT', order: 22, chapterCount: 8, aliases: ['sng', 'song', 'sos', 'cant', 'song of solomon', 'song of songs'] },
  { id: 'ISA', name: 'Isaiah', shortName: 'Isa', testament: 'OT', order: 23, chapterCount: 66, aliases: ['isa', 'is', 'isaiah'] },
  { id: 'JER', name: 'Jeremiah', shortName: 'Jer', testament: 'OT', order: 24, chapterCount: 52, aliases: ['jer', 'je', 'jr', 'jeremiah'] },
  { id: 'LAM', name: 'Lamentations', shortName: 'Lam', testament: 'OT', order: 25, chapterCount: 5, aliases: ['lam', 'la', 'lamentations'] },
  { id: 'EZK', name: 'Ezekiel', shortName: 'Ezek', testament: 'OT', order: 26, chapterCount: 48, aliases: ['ezk', 'ezek', 'eze', 'ezekiel'] },
  { id: 'DAN', name: 'Daniel', shortName: 'Dan', testament: 'OT', order: 27, chapterCount: 12, aliases: ['dan', 'da', 'dn', 'daniel'] },
  { id: 'HOS', name: 'Hosea', shortName: 'Hos', testament: 'OT', order: 28, chapterCount: 14, aliases: ['hos', 'ho', 'hosea'] },
  { id: 'JOL', name: 'Joel', shortName: 'Joel', testament: 'OT', order: 29, chapterCount: 3, aliases: ['jol', 'jl', 'joel'] },
  { id: 'AMO', name: 'Amos', shortName: 'Amos', testament: 'OT', order: 30, chapterCount: 9, aliases: ['amo', 'am', 'amos'] },
  { id: 'OBA', name: 'Obadiah', shortName: 'Obad', testament: 'OT', order: 31, chapterCount: 1, aliases: ['oba', 'ob', 'obad', 'obadiah'] },
  { id: 'JON', name: 'Jonah', shortName: 'Jonah', testament: 'OT', order: 32, chapterCount: 4, aliases: ['jon', 'jnh', 'jonah'] },
  { id: 'MIC', name: 'Micah', shortName: 'Mic', testament: 'OT', order: 33, chapterCount: 7, aliases: ['mic', 'mi', 'micah'] },
  { id: 'NAM', name: 'Nahum', shortName: 'Nah', testament: 'OT', order: 34, chapterCount: 3, aliases: ['nam', 'nah', 'na', 'nahum'] },
  { id: 'HAB', name: 'Habakkuk', shortName: 'Hab', testament: 'OT', order: 35, chapterCount: 3, aliases: ['hab', 'hb', 'habakkuk'] },
  { id: 'ZEP', name: 'Zephaniah', shortName: 'Zeph', testament: 'OT', order: 36, chapterCount: 3, aliases: ['zep', 'zeph', 'zp', 'zephaniah'] },
  { id: 'HAG', name: 'Haggai', shortName: 'Hag', testament: 'OT', order: 37, chapterCount: 2, aliases: ['hag', 'hg', 'haggai'] },
  { id: 'ZEC', name: 'Zechariah', shortName: 'Zech', testament: 'OT', order: 38, chapterCount: 14, aliases: ['zec', 'zech', 'zc', 'zechariah'] },
  { id: 'MAL', name: 'Malachi', shortName: 'Mal', testament: 'OT', order: 39, chapterCount: 4, aliases: ['mal', 'ml', 'malachi'] },

  // New Testament (27 books)
  { id: 'MAT', name: 'Matthew', shortName: 'Matt', testament: 'NT', order: 40, chapterCount: 28, aliases: ['mat', 'matt', 'mt', 'matthew'] },
  { id: 'MRK', name: 'Mark', shortName: 'Mark', testament: 'NT', order: 41, chapterCount: 16, aliases: ['mrk', 'mk', 'mr', 'mark'] },
  { id: 'LUK', name: 'Luke', shortName: 'Luke', testament: 'NT', order: 42, chapterCount: 24, aliases: ['luk', 'lk', 'lu', 'luke'] },
  { id: 'JHN', name: 'John', shortName: 'John', testament: 'NT', order: 43, chapterCount: 21, aliases: ['jhn', 'jn', 'joh', 'john'] },
  { id: 'ACT', name: 'Acts', shortName: 'Acts', testament: 'NT', order: 44, chapterCount: 28, aliases: ['act', 'ac', 'acts'] },
  { id: 'ROM', name: 'Romans', shortName: 'Rom', testament: 'NT', order: 45, chapterCount: 16, aliases: ['rom', 'ro', 'rm', 'romans'] },
  { id: '1CO', name: '1 Corinthians', shortName: '1 Cor', testament: 'NT', order: 46, chapterCount: 16, aliases: ['1co', '1cor', '1 cor', '1 corinthians', 'first corinthians'] },
  { id: '2CO', name: '2 Corinthians', shortName: '2 Cor', testament: 'NT', order: 47, chapterCount: 13, aliases: ['2co', '2cor', '2 cor', '2 corinthians', 'second corinthians'] },
  { id: 'GAL', name: 'Galatians', shortName: 'Gal', testament: 'NT', order: 48, chapterCount: 6, aliases: ['gal', 'ga', 'galatians'] },
  { id: 'EPH', name: 'Ephesians', shortName: 'Eph', testament: 'NT', order: 49, chapterCount: 6, aliases: ['eph', 'ephes', 'ephesians'] },
  { id: 'PHP', name: 'Philippians', shortName: 'Phil', testament: 'NT', order: 50, chapterCount: 4, aliases: ['php', 'phil', 'pp', 'philippians'] },
  { id: 'COL', name: 'Colossians', shortName: 'Col', testament: 'NT', order: 51, chapterCount: 4, aliases: ['col', 'co', 'colossians'] },
  { id: '1TH', name: '1 Thessalonians', shortName: '1 Thess', testament: 'NT', order: 52, chapterCount: 5, aliases: ['1th', '1thess', '1 thess', '1 thessalonians', 'first thessalonians'] },
  { id: '2TH', name: '2 Thessalonians', shortName: '2 Thess', testament: 'NT', order: 53, chapterCount: 3, aliases: ['2th', '2thess', '2 thess', '2 thessalonians', 'second thessalonians'] },
  { id: '1TI', name: '1 Timothy', shortName: '1 Tim', testament: 'NT', order: 54, chapterCount: 6, aliases: ['1ti', '1tim', '1 tim', '1 timothy', 'first timothy'] },
  { id: '2TI', name: '2 Timothy', shortName: '2 Tim', testament: 'NT', order: 55, chapterCount: 4, aliases: ['2ti', '2tim', '2 tim', '2 timothy', 'second timothy'] },
  { id: 'TIT', name: 'Titus', shortName: 'Titus', testament: 'NT', order: 56, chapterCount: 3, aliases: ['tit', 'ti', 'titus'] },
  { id: 'PHM', name: 'Philemon', shortName: 'Phlm', testament: 'NT', order: 57, chapterCount: 1, aliases: ['phm', 'phlm', 'philemon'] },
  { id: 'HEB', name: 'Hebrews', shortName: 'Heb', testament: 'NT', order: 58, chapterCount: 13, aliases: ['heb', 'he', 'hebrews'] },
  { id: 'JAS', name: 'James', shortName: 'Jas', testament: 'NT', order: 59, chapterCount: 5, aliases: ['jas', 'jm', 'jam', 'james'] },
  { id: '1PE', name: '1 Peter', shortName: '1 Pet', testament: 'NT', order: 60, chapterCount: 5, aliases: ['1pe', '1pet', '1 pet', '1 peter', 'first peter'] },
  { id: '2PE', name: '2 Peter', shortName: '2 Pet', testament: 'NT', order: 61, chapterCount: 3, aliases: ['2pe', '2pet', '2 pet', '2 peter', 'second peter'] },
  { id: '1JN', name: '1 John', shortName: '1 John', testament: 'NT', order: 62, chapterCount: 5, aliases: ['1jn', '1john', '1 john', '1 jn', 'first john'] },
  { id: '2JN', name: '2 John', shortName: '2 John', testament: 'NT', order: 63, chapterCount: 1, aliases: ['2jn', '2john', '2 john', '2 jn', 'second john'] },
  { id: '3JN', name: '3 John', shortName: '3 John', testament: 'NT', order: 64, chapterCount: 1, aliases: ['3jn', '3john', '3 john', '3 jn', 'third john'] },
  { id: 'JUD', name: 'Jude', shortName: 'Jude', testament: 'NT', order: 65, chapterCount: 1, aliases: ['jud', 'jd', 'jude'] },
  { id: 'REV', name: 'Revelation', shortName: 'Rev', testament: 'NT', order: 66, chapterCount: 22, aliases: ['rev', 're', 'rv', 'revelation', 'revelations'] },
];

export const FULL_CANON_BOOKS: BibleBook[] = CANONICAL_BOOK_SPECS.map((spec) => ({
  id: spec.id,
  name: spec.name,
  shortName: spec.shortName,
  testament: spec.testament,
  order: spec.order,
  availableChapters: Array.from({ length: spec.chapterCount }, (_, idx) => idx + 1),
}));

export const CANON_CHAPTER_COUNTS: Record<string, number> = Object.fromEntries(
  CANONICAL_BOOK_SPECS.map((spec) => [spec.id, spec.chapterCount])
);

export const CANON_BOOK_ALIASES: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const spec of CANONICAL_BOOK_SPECS) {
    for (const alias of spec.aliases) {
      map[alias] = spec.id;
    }
  }
  return map;
})();
