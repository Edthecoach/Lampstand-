import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readCliArg(flag: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === flag && args[i + 1]) {
      return args[i + 1];
    }
    if (arg.startsWith(`${flag}=`)) {
      return arg.slice(flag.length + 1);
    }
  }
  return undefined;
}

const IS_PROD = process.env.NODE_ENV === 'production';
const CLI_PORT = Number(readCliArg('--port'));
const PORT =
  (Number.isInteger(CLI_PORT) && CLI_PORT > 0 && CLI_PORT <= 65535 ? CLI_PORT : 0) ||
  Number(process.env.PORT) ||
  3000;
const HOST = readCliArg('--host')?.trim() || '0.0.0.0';

let cachedGeminiKey = '';
let cachedGeminiAi: GoogleGenAI | null = null;
let cachedAudioAi: GoogleGenAI | null = null;

function getGeminiAi(apiKey: string): GoogleGenAI {
  if (!cachedGeminiAi || cachedGeminiKey !== apiKey) {
    cachedGeminiKey = apiKey;
    cachedGeminiAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedAudioAi = null;
  }
  return cachedGeminiAi;
}

function getAudioAi(apiKey: string): GoogleGenAI {
  if (!cachedAudioAi || cachedGeminiKey !== apiKey) {
    cachedGeminiKey = apiKey;
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedGeminiAi = null;
  }
  return cachedAudioAi;
}

const STUDIO_VOICES = new Set(['Kore', 'Charon', 'Fenrir', 'Zephyr', 'Puck']);
const READING_STYLE_PROMPTS: Record<string, string> = {
  calm: 'Calm, warm, reverent Scripture reading at a steady, natural pace',
  devotional: 'Soft, unhurried, meditative devotional reading with gentle pauses',
  clear: 'Clear, articulate, accessible reading ideal for Bible study and teaching',
  dramatic: 'Expressive, dignified storytelling reading suited to biblical narrative',
};

const ttsCache = new Map<string, string>();
const TTS_CACHE_MAX_ITEMS = 80;
const ttsRateMap = new Map<string, { count: number; resetAt: number }>();

function checkTtsRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ttsRateMap.get(ip);
  if (!entry || now >= entry.resetAt) {
    if (ttsRateMap.size > 500) {
      for (const [k, v] of ttsRateMap.entries()) {
        if (now >= v.resetAt) ttsRateMap.delete(k);
      }
    }
    ttsRateMap.set(ip, { count: 1, resetAt: now + 10 * 60_000 });
    return true;
  }
  if (entry.count >= 150) return false;
  entry.count += 1;
  return true;
}

// Canonical 66-book USFM IDs and exact chapter counts (1,189 total chapters)
const CANON_CHAPTER_COUNTS: Record<string, number> = {
  GEN: 50, EXO: 40, LEV: 27, NUM: 36, DEU: 34, JOS: 24, JDG: 21, RUT: 4,
  '1SA': 31, '2SA': 24, '1KI': 22, '2KI': 25, '1CH': 29, '2CH': 36, EZR: 10, NEH: 13,
  EST: 10, JOB: 42, PSA: 150, PRO: 31, ECC: 12, SNG: 8, ISA: 66, JER: 52,
  LAM: 5, EZK: 48, DAN: 12, HOS: 14, JOL: 3, AMO: 9, OBA: 1, JON: 4,
  MIC: 7, NAM: 3, HAB: 3, ZEP: 3, HAG: 2, ZEC: 14, MAL: 4,
  MAT: 28, MRK: 16, LUK: 24, JHN: 21, ACT: 28, ROM: 16, '1CO': 16, '2CO': 13,
  GAL: 6, EPH: 6, PHP: 4, COL: 4, '1TH': 5, '2TH': 3, '1TI': 6, '2TI': 4,
  TIT: 3, PHM: 1, HEB: 13, JAS: 5, '1PE': 5, '2PE': 3, '1JN': 5, '2JN': 1,
  '3JN': 1, JUD: 1, REV: 22,
};

const VALID_BOOK_IDS = new Set(Object.keys(CANON_CHAPTER_COUNTS));

// Closed allowlist mapping Lampstand public-domain translations to HelloAO Free Use Bible API IDs
const SCRIPTURE_TRANSLATION_MAP: Record<string, string> = {
  WEB: 'eng_web',
  KJV: 'eng_kjv',
  BSB: 'BSB',
};

interface ParsedScriptureVerse {
  verse: number;
  text: string;
  heading?: string;
}

const scriptureCache = new Map<string, ParsedScriptureVerse[]>();
const SCRIPTURE_CACHE_MAX_ITEMS = 500;
const scriptureRateMap = new Map<string, { count: number; resetAt: number }>();

function checkScriptureRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = scriptureRateMap.get(ip);
  if (!entry || now >= entry.resetAt) {
    if (scriptureRateMap.size > 500) {
      for (const [k, v] of scriptureRateMap.entries()) {
        if (now >= v.resetAt) scriptureRateMap.delete(k);
      }
    }
    scriptureRateMap.set(ip, { count: 1, resetAt: now + 10 * 60_000 });
    return true;
  }
  if (entry.count >= 400) return false;
  entry.count += 1;
  return true;
}

function flattenHelloAoContent(items: unknown): string {
  if (!Array.isArray(items)) return '';
  const parts: string[] = [];
  for (const part of items) {
    if (typeof part === 'string') {
      parts.push(part);
    } else if (part && typeof part === 'object') {
      const rec = part as Record<string, unknown>;
      if (typeof rec.text === 'string') {
        parts.push(rec.text);
      } else if (rec.lineBreak === true) {
        parts.push(' ');
      }
    }
  }
  return parts
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?’”)\]])/g, '$1')
    .replace(/([‘“(])\s+/g, '$1')
    .trim();
}

function parseHelloAoChapter(rawData: unknown): ParsedScriptureVerse[] {
  if (!rawData || typeof rawData !== 'object') return [];
  const chapterObj = (rawData as { chapter?: { content?: unknown } }).chapter;
  if (!chapterObj || !Array.isArray(chapterObj.content)) return [];

  const verses: ParsedScriptureVerse[] = [];
  let pendingHeading: string | undefined;

  for (const block of chapterObj.content) {
    if (!block || typeof block !== 'object') continue;
    const item = block as Record<string, unknown>;
    if (item.type === 'heading' || item.type === 'hebrew_subtitle') {
      const headingText = flattenHelloAoContent(item.content);
      if (headingText) {
        pendingHeading = pendingHeading ? `${pendingHeading} — ${headingText}` : headingText;
      }
      continue;
    }

    if (item.type === 'verse') {
      const verseNum = Number(item.number);
      if (!Number.isInteger(verseNum) || verseNum < 1) continue;
      const text = flattenHelloAoContent(item.content);
      if (!text) continue;
      verses.push({
        verse: verseNum,
        text,
        ...(pendingHeading ? { heading: pendingHeading } : {}),
      });
      pendingHeading = undefined;
    }
  }

  return verses;
}

const VALID_MODES = new Set(['explore', 'study', 'preach']);
const VALID_TRADITIONS = new Set([
  'no_preference',
  'non_denominational',
  'reformed',
  'wesleyan_methodist',
  'baptist',
  'anglican_liturgical',
  'pentecostal_charismatic',
  'catholic',
  'orthodox',
  'anabaptist',
]);

// Server-side crisis / pastoral-care safety patterns (defense-in-depth)
const CRISIS_PATTERNS: RegExp[] = [
  /\b(kill myself|end my life|commit suicide|suicidal|want to die|wish i were dead|don'?t want to live|better off dead)\b/i,
  /\b(self[- ]?harm|cut myself|cutting myself|hurt myself|overdose)\b/i,
  /\b(he hits me|she hits me|abusing me|domestic violence|sexual assault|raped|unsafe at home|physically abused)\b/i,
];

const PASTORAL_CARE_PATTERNS: RegExp[] = [
  /\b(depress(ed|ion)|panic attack|severe anxiety|grief|grieving|lost my (spouse|wife|husband|child|mom|dad|parent|baby)|miscarriage)\b/i,
  /\b(divorce|affair|unfaithful|marriage is falling apart|addict(ed|ion)|alcoholism|pornography|shame|unforgivable sin)\b/i,
  /\b(feel abandoned by god|god hates me|losing my faith|spiritual abuse|toxic church|burnout|so lonely)\b/i,
];

function detectServerSafety(text: string): 'none' | 'pastoral_care' | 'crisis' {
  if (CRISIS_PATTERNS.some((rx) => rx.test(text))) return 'crisis';
  if (PASTORAL_CARE_PATTERNS.some((rx) => rx.test(text))) return 'pastoral_care';
  return 'none';
}

interface RawCitation {
  bookId?: unknown;
  chapter?: unknown;
  verseStart?: unknown;
  verseEnd?: unknown;
  note?: unknown;
}

interface CleanCitation {
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
  note: string;
}

function sanitizeCitations(rawList: unknown): CleanCitation[] {
  if (!Array.isArray(rawList)) return [];
  const results: CleanCitation[] = [];
  const seen = new Set<string>();

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as RawCitation;
    const bookId = typeof raw.bookId === 'string' ? raw.bookId.trim().toUpperCase() : '';
    const chapter = Number(raw.chapter);
    const verseStart = Number(raw.verseStart);
    const verseEndNum = raw.verseEnd !== undefined && raw.verseEnd !== null ? Number(raw.verseEnd) : undefined;
    const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 260) : '';

    if (!VALID_BOOK_IDS.has(bookId)) continue;
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > 150) continue;
    if (!Number.isInteger(verseStart) || verseStart < 1 || verseStart > 176) continue;

    let verseEnd: number | undefined;
    if (
      verseEndNum !== undefined &&
      Number.isInteger(verseEndNum) &&
      verseEndNum >= verseStart &&
      verseEndNum <= Math.min(176, verseStart + 25)
    ) {
      verseEnd = verseEndNum > verseStart ? verseEndNum : undefined;
    }

    const key = `${bookId}:${chapter}:${verseStart}-${verseEnd ?? verseStart}`;
    if (seen.has(key)) continue;
    seen.add(key);

    results.push({
      bookId,
      chapter,
      verseStart,
      ...(verseEnd ? { verseEnd } : {}),
      note: note || 'Referenced in this study answer.',
    });

    if (results.length >= 6) break;
  }

  return results;
}

function buildSystemInstruction(mode: string, tradition: string): string {
  const modeGuidance =
    mode === 'preach'
      ? 'MODE = PREACH (experienced pastor/preacher): Offer clear exegetical insight, the passage’s big idea, structural movement, theological tension, and pastoral/homiletical application angles—still concise, calm, and clear.'
      : mode === 'study'
        ? 'MODE = STUDY (intermediate student/group leader): Offer thoughtful literary and historical context, flow of argument, cross-Scripture connections, and accessible explanations of key Greek/Hebrew ideas.'
        : 'MODE = EXPLORE (beginner/new to the Bible): Use warm, everyday plain language. Keep paragraphs short and approachable. Avoid seminary jargon—or explain any biblical term simply.';

  return [
    'You are the calm, trustworthy Bible study assistant inside Lampstand.',
    modeGuidance,
    `User’s optional tradition filter: ${tradition} (use only to be aware of background terminology; NEVER bias or push one denomination over others).`,
    '',
    'NON-NEGOTIABLE RULES:',
    '1. NEVER quote, transcribe, or fabricate verbatim Bible verse text inside answerParagraphs, keyTakeaways, viewpoints, or discussionQuestions. Lampstand ALWAYS renders verbatim Scripture directly from its public-domain data layer using your structured citations array. Refer to passages by book/chapter/verse and summarize in plain language.',
    '2. ALWAYS include at least 1–4 specific, accurate Scripture citations in the `citations` array using canonical 3-character USFM bookIds (e.g. GEN, EXO, PSA, PRO, ISA, MAT, MRK, LUK, JHN, ACT, ROM, 1CO, 2CO, GAL, EPH, PHP, COL, HEB, JAS, 1PE, 1JN, REV).',
    '3. Lampstand includes the full 66-book, 1,189-chapter Protestant Bible (WEB, KJV, and BSB) with live verbatim verse lookup. Cite the most directly relevant canonical chapters and verses anywhere across Old and New Testaments so Lampstand can render them verbatim as interactive verse cards.',
    '4. DISPUTED DOCTRINAL TOPICS: If the question touches a topic where faithful Christians genuinely disagree (e.g., baptism, communion/Eucharist, predestination & free will, spiritual gifts, end times/eschatology, creation timeline, church governance, women in ministry, eternal security, Sabbath), set `isDisputedTopic: true`, name the topic in `disputedTopicLabel`, state what Christians hold in common in `sharedGround`, and present 2–4 major viewpoints fairly in `viewpoints` with explicit tradition labels (e.g., Reformed, Wesleyan/Arminian, Catholic, Eastern Orthodox, Baptist, Anglican, Pentecostal/Charismatic, Anabaptist). Never push or endorse one viewpoint.',
    '5. PASTORAL CARE & CRISIS SAFETY: If the user shares deep grief, emotional distress, marital crisis, addiction, abuse, spiritual trauma, or suicidal thoughts, set `safetyCategory` to "crisis" (for self-harm/suicide/abuse/imminent danger) or "pastoral_care" (for heavy personal pain/counseling needs), and write a warm, humble `pastoralEncouragement` inviting them to speak with a local pastor, trusted friend, or licensed counselor.',
    '6. Keep tone calm, respectful, clear, and concise (typically 2–4 well-crafted paragraphs). Return strictly valid JSON matching the requested schema.',
  ].join('\n');
}

const ASK_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Short, calm plain-language title summarizing the answer (4 to 10 words).',
    },
    answerParagraphs: {
      type: 'array',
      items: { type: 'string' },
      description:
        '2 to 4 clear plain-language paragraphs answering the question without quoting verbatim verse text.',
    },
    keyTakeaways: {
      type: 'array',
      items: { type: 'string' },
      description: 'Optional 2 to 3 short takeaways when helpful.',
    },
    citations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          bookId: {
            type: 'string',
            description: '3-character canonical USFM book ID such as GEN, PSA, MAT, JHN, ROM, 1CO, PHP.',
          },
          chapter: { type: 'integer' },
          verseStart: { type: 'integer' },
          verseEnd: { type: 'integer' },
          note: {
            type: 'string',
            description: 'Brief 1-sentence reason why this passage speaks to the question.',
          },
        },
        required: ['bookId', 'chapter', 'verseStart', 'note'],
      },
      description: '1 to 5 specific Scripture citations that Lampstand will render verbatim from its data layer.',
    },
    isDisputedTopic: {
      type: 'boolean',
      description: 'True if major Christian traditions hold differing views on this topic.',
    },
    disputedTopicLabel: {
      type: 'string',
      description: 'Short label for the doctrinal topic when isDisputedTopic is true.',
    },
    sharedGround: {
      type: 'string',
      description: 'What major Christian traditions still agree on regarding this topic.',
    },
    viewpoints: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          tradition: {
            type: 'string',
            description: 'Tradition label, e.g. Reformed, Wesleyan / Arminian, Catholic, Orthodox, Baptist, Pentecostal.',
          },
          summary: {
            type: 'string',
            description: 'Fair, charitable 1 to 2 sentence explanation of this viewpoint without quoting Scripture verbatim.',
          },
          citations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                bookId: { type: 'string' },
                chapter: { type: 'integer' },
                verseStart: { type: 'integer' },
                verseEnd: { type: 'integer' },
                note: { type: 'string' },
              },
              required: ['bookId', 'chapter', 'verseStart', 'note'],
            },
          },
        },
        required: ['tradition', 'summary', 'citations'],
      },
    },
    discussionQuestions: {
      type: 'array',
      items: { type: 'string' },
      description: 'Include 3 to 5 thoughtful discussion questions when asked for discussion questions or group study.',
    },
    safetyCategory: {
      type: 'string',
      enum: ['none', 'pastoral_care', 'crisis'],
    },
    pastoralEncouragement: {
      type: 'string',
      description: 'Warm, grounded encouragement to talk with a pastor or counselor when safetyCategory is not none.',
    },
    followUpPrompts: {
      type: 'array',
      items: { type: 'string' },
      description: '2 to 3 short natural next questions the user might ask.',
    },
  },
  required: ['title', 'answerParagraphs', 'citations', 'isDisputedTopic', 'safetyCategory'],
};

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  input: string,
  systemInstruction: string
): Promise<string> {
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ASK_RESPONSE_SCHEMA,
        },
      });
      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error('Empty response received from Gemini API.');
      }
      return text;
    } catch (err) {
      lastError = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      const retryable = status === 500 || status === 502 || status === 503 || status === 504;
      if (!retryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 700 * attempt));
    }
  }

  throw lastError;
}

const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const askRateMap = new Map<string, { count: number; resetAt: number }>();

function checkAskRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = askRateMap.get(ip);
  if (!entry || now >= entry.resetAt) {
    if (askRateMap.size > 500) {
      for (const [k, v] of askRateMap.entries()) {
        if (now >= v.resetAt) askRateMap.delete(k);
      }
    }
    askRateMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) return false;
  entry.count += 1;
  return true;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '64kb' }));

  const serverStartedAt = Date.now();
  let askRequestsSinceBoot = 0;
  let billingCheckoutAttemptsSinceBoot = 0;

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  const billingRateMap = new Map<string, { count: number; resetAt: number }>();
  const checkBillingRateLimit = (key: string): boolean => {
    const now = Date.now();
    const existing = billingRateMap.get(key);
    if (!existing || existing.resetAt <= now) {
      billingRateMap.set(key, { count: 1, resetAt: now + 10 * 60_000 });
      return true;
    }
    if (existing.count >= 15) return false;
    existing.count += 1;
    return true;
  };

  const getPayPalConfig = () => {
    const environment: 'live' | 'sandbox' =
      process.env.PAYPAL_ENV?.trim().toLowerCase() === 'live' ? 'live' : 'sandbox';
    const apiBase =
      environment === 'live'
        ? 'https://api-m.paypal.com'
        : 'https://api-m.sandbox.paypal.com';
    return {
      environment,
      apiBase,
      clientId: process.env.PAYPAL_CLIENT_ID?.trim() || '',
      clientSecret: process.env.PAYPAL_CLIENT_SECRET?.trim() || '',
      planMonthly: process.env.PAYPAL_PLAN_ID_MONTHLY?.trim() || '',
      planAnnual: process.env.PAYPAL_PLAN_ID_ANNUAL?.trim() || '',
    };
  };

  const getSafeAppBaseUrl = (req: Request): string => {
    const envUrl = process.env.APP_URL?.trim();
    if (envUrl && envUrl !== 'MY_APP_URL') {
      try {
        const parsed = new URL(envUrl);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
        }
      } catch {
        // fall through to request host
      }
    }
    const rawProto = req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
    const proto = rawProto === 'https' || req.protocol === 'https' ? 'https' : 'http';
    const rawHost = (req.header('x-forwarded-host') || req.header('host') || 'localhost:3000')
      .split(',')[0]
      .trim();
    const safeHost = /^[a-z0-9.-]+(:\d{1,5})?$/i.test(rawHost) ? rawHost : 'localhost:3000';
    return `${proto}://${safeHost}`;
  };

  const isTrustedPayPalApproveUrl = (rawUrl: unknown): rawUrl is string => {
    if (typeof rawUrl !== 'string') return false;
    try {
      const parsed = new URL(rawUrl);
      return (
        parsed.protocol === 'https:' &&
        (parsed.hostname === 'paypal.com' || parsed.hostname.endsWith('.paypal.com'))
      );
    } catch {
      return false;
    }
  };

  const fetchPayPalAccessToken = async (
    apiBase: string,
    clientId: string,
    clientSecret: string
  ): Promise<string> => {
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const tokenResp = await fetch(`${apiBase}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });
    if (!tokenResp.ok) {
      throw new Error(`PayPal OAuth failed (${tokenResp.status})`);
    }
    const tokenData = (await tokenResp.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      throw new Error('PayPal OAuth did not return an access token');
    }
    return tokenData.access_token;
  };

  app.get('/api/billing/status', (_req: Request, res: Response) => {
    const cfg = getPayPalConfig();
    const configured = Boolean(
      cfg.clientId && cfg.clientSecret && (cfg.planMonthly || cfg.planAnnual)
    );
    res.json({
      configured,
      provider: 'paypal',
      mode: configured ? 'paypal' : 'placeholder',
      environment: cfg.environment,
      plans: {
        free: { priceCents: 0, askDailyLimit: 5 },
        proMonthly: { priceCents: 700, interval: 'month' },
        proAnnual: { priceCents: 5900, interval: 'year' },
      },
    });
  });

  app.get('/api/admin/system-stats', (req: Request, res: Response) => {
    const clientKey = req.ip || 'unknown';
    if (!checkBillingRateLimit(`stats:${clientKey}`)) {
      res.status(429).json({ error: 'Too many requests.' });
      return;
    }
    const cfg = getPayPalConfig();
    const paypalConfigured = Boolean(
      cfg.clientId && cfg.clientSecret && (cfg.planMonthly || cfg.planAnnual)
    );
    const rawGemini = process.env.GEMINI_API_KEY?.trim() || '';
    const geminiConfigured = Boolean(rawGemini && rawGemini !== 'MY_GEMINI_API_KEY');
    const mem = process.memoryUsage();
    res.json({
      ok: true,
      serverTimeIso: new Date().toISOString(),
      startedAtIso: new Date(serverStartedAt).toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: IS_PROD ? 'production' : 'development',
      nodeVersion: process.version,
      memoryRssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
      memoryHeapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
      services: {
        geminiConfigured,
        paypalConfigured,
        paypalEnvironment: cfg.environment,
        paypalMonthlyPlanConfigured: Boolean(cfg.planMonthly),
        paypalAnnualPlanConfigured: Boolean(cfg.planAnnual),
        paypalWebhookConfigured: Boolean(process.env.PAYPAL_WEBHOOK_ID?.trim()),
      },
      sessionMetrics: {
        askRequestsSinceBoot,
        billingCheckoutAttemptsSinceBoot,
      },
    });
  });

  app.post('/api/billing/checkout', async (req: Request, res: Response) => {
    billingCheckoutAttemptsSinceBoot += 1;
    const clientKey = req.ip || 'unknown';
    if (!checkBillingRateLimit(clientKey)) {
      res.status(429).json({
        configured: false,
        mode: 'placeholder',
        message: 'Too many checkout requests. Please wait a few minutes and try again.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const interval = body?.interval === 'monthly' ? 'monthly' : 'annual';
    const rawEmail = typeof body?.email === 'string' ? body.email.trim().slice(0, 254) : '';
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : undefined;

    const cfg = getPayPalConfig();
    const planId = interval === 'monthly' ? cfg.planMonthly : cfg.planAnnual;

    if (!cfg.clientId || !cfg.clientSecret || !planId) {
      res.json({
        configured: false,
        mode: 'placeholder',
        environment: cfg.environment,
        interval,
        message:
          'PayPal checkout is currently in placeholder mode. Add PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, and PAYPAL_PLAN_ID_MONTHLY / PAYPAL_PLAN_ID_ANNUAL to your server secrets to enable live PayPal subscriptions.',
      });
      return;
    }

    try {
      const accessToken = await fetchPayPalAccessToken(
        cfg.apiBase,
        cfg.clientId,
        cfg.clientSecret
      );
      const appBase = getSafeAppBaseUrl(req);
      const subscriptionPayload: Record<string, unknown> = {
        plan_id: planId,
        application_context: {
          brand_name: 'Lampstand',
          locale: 'en-US',
          shipping_preference: 'NO_SHIPPING',
          user_action: 'SUBSCRIBE_NOW',
          return_url: `${appBase}/?billing=paypal_return`,
          cancel_url: `${appBase}/?billing=paypal_cancel`,
        },
      };
      if (validEmail) {
        subscriptionPayload.subscriber = { email_address: validEmail };
      }

      const subResp = await fetch(`${cfg.apiBase}/v1/billing/subscriptions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(subscriptionPayload),
      });

      if (!subResp.ok) {
        res.status(502).json({
          configured: false,
          mode: 'placeholder',
          environment: cfg.environment,
          interval,
          message:
            'PayPal could not create a subscription session right now. Double-check your PayPal Client ID, Secret, Plan IDs, and PAYPAL_ENV (sandbox vs. live).',
        });
        return;
      }

      const subData = (await subResp.json()) as {
        id?: string;
        links?: Array<{ rel?: string; href?: string }>;
      };
      const approveHref = subData.links?.find((link) => link.rel === 'approve')?.href;

      if (!isTrustedPayPalApproveUrl(approveHref)) {
        res.status(502).json({
          configured: false,
          mode: 'placeholder',
          environment: cfg.environment,
          interval,
          message: 'PayPal did not return a valid approval URL.',
        });
        return;
      }

      res.json({
        configured: true,
        mode: 'paypal',
        environment: cfg.environment,
        interval,
        subscriptionId: subData.id,
        checkoutUrl: approveHref,
        message: 'Redirecting to PayPal…',
      });
    } catch {
      res.status(502).json({
        configured: false,
        mode: 'placeholder',
        environment: cfg.environment,
        interval,
        message:
          'Could not connect to PayPal right now. Check your server PayPal credentials or use Preview Pro below.',
      });
    }
  });

  app.post('/api/billing/paypal/verify', async (req: Request, res: Response) => {
    const clientKey = req.ip || 'unknown';
    if (!checkBillingRateLimit(clientKey)) {
      res.status(429).json({ verified: false, message: 'Too many requests.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const subscriptionId =
      typeof body?.subscriptionId === 'string' ? body.subscriptionId.trim() : '';
    if (!/^[A-Za-z0-9-]{6,40}$/.test(subscriptionId)) {
      res.status(400).json({ verified: false, message: 'Invalid PayPal subscription ID.' });
      return;
    }

    const cfg = getPayPalConfig();
    if (!cfg.clientId || !cfg.clientSecret) {
      res.json({ verified: false, message: 'PayPal billing is not configured on the server.' });
      return;
    }

    try {
      const accessToken = await fetchPayPalAccessToken(
        cfg.apiBase,
        cfg.clientId,
        cfg.clientSecret
      );
      const lookupResp = await fetch(
        `${cfg.apiBase}/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json',
          },
        }
      );
      if (!lookupResp.ok) {
        res.status(502).json({ verified: false, message: 'Could not verify PayPal subscription.' });
        return;
      }
      const data = (await lookupResp.json()) as { status?: string; plan_id?: string };
      const status = typeof data.status === 'string' ? data.status.toUpperCase() : 'UNKNOWN';
      const verified = status === 'ACTIVE' || status === 'APPROVED';
      res.json({ verified, status });
    } catch {
      res.status(502).json({ verified: false, message: 'Could not reach PayPal to verify status.' });
    }
  });

  app.post('/api/audio/tts', async (req: Request, res: Response) => {
    const clientKey = req.ip || 'unknown';
    if (!checkTtsRateLimit(clientKey)) {
      res.status(429).json({
        error: 'Audio narration limit reached for now. Switch to Device Voice (Offline) or try again shortly.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'Studio voices require a Gemini API key on the server. Using Device Voice instead.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!rawText || rawText.length > 1200) {
      res.status(400).json({ error: 'Text must be between 1 and 1,200 characters.' });
      return;
    }

    const rawVoice = typeof body?.voice === 'string' ? body.voice.trim() : 'Kore';
    const voice = STUDIO_VOICES.has(rawVoice) ? rawVoice : 'Kore';

    const rawStyle = typeof body?.style === 'string' ? body.style.trim() : 'calm';
    const styleKey = rawStyle in READING_STYLE_PROMPTS ? rawStyle : 'calm';
    const stylePrompt = READING_STYLE_PROMPTS[styleKey];

    const cacheKey = `${voice}|${styleKey}|${rawText}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({
        audioBase64: cached,
        mimeType: 'audio/wav',
        voice,
        style: styleKey,
        cached: true,
      });
      return;
    }

    try {
      const interaction = await getAudioAi(apiKey).interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: rawText,
            annotations: [
              {
                type: 'speech_metadata',
                style: stylePrompt,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice,
            },
          ],
        },
        store: false,
      });

      const audioData = interaction.output_audio?.data;
      if (!audioData) {
        res.status(502).json({ error: 'Studio voice did not return audio data.' });
        return;
      }

      if (ttsCache.size >= TTS_CACHE_MAX_ITEMS) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, audioData);

      res.json({
        audioBase64: audioData,
        mimeType: interaction.output_audio?.mime_type || 'audio/wav',
        voice,
        style: styleKey,
        cached: false,
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message.includes('429')
          ? 'Studio voice quota is busy right now. Falling back to Device Voice.'
          : 'Studio voice is temporarily unavailable. Falling back to Device Voice.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ask', async (req: Request, res: Response) => {
    askRequestsSinceBoot += 1;
    const clientKey = req.ip || 'unknown';
    if (!checkAskRateLimit(clientKey)) {
      res.status(429).json({
        error: 'You have asked several questions in a row. Please pause for a few minutes and try again.',
      });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid request payload.' });
      return;
    }

    const rawQuestion = typeof body.question === 'string' ? body.question.trim() : '';
    if (!rawQuestion || rawQuestion.length > 1200) {
      res.status(400).json({ error: 'Please enter a question (up to 1,200 characters).' });
      return;
    }

    const mode =
      typeof body.mode === 'string' && VALID_MODES.has(body.mode) ? body.mode : 'explore';
    const tradition =
      typeof body.tradition === 'string' && VALID_TRADITIONS.has(body.tradition)
        ? body.tradition
        : 'no_preference';

    // Validate optional passageContext strictly
    let passageBlock = '';
    let fallbackCitation: CleanCitation | null = null;
    if (body.passageContext && typeof body.passageContext === 'object') {
      const pc = body.passageContext as Record<string, unknown>;
      const bookId = typeof pc.bookId === 'string' ? pc.bookId.trim().toUpperCase() : '';
      const bookName = typeof pc.bookName === 'string' ? pc.bookName.trim().slice(0, 60) : bookId;
      const chapter = Number(pc.chapter);
      const verseStart = pc.verseStart !== undefined ? Number(pc.verseStart) : undefined;
      const verseEnd = pc.verseEnd !== undefined ? Number(pc.verseEnd) : undefined;
      const translationId =
        typeof pc.translationId === 'string' && ['WEB', 'KJV', 'BSB'].includes(pc.translationId)
          ? pc.translationId
          : 'WEB';
      const passageText =
        typeof pc.passageText === 'string' ? pc.passageText.trim().slice(0, 6000) : '';

      if (VALID_BOOK_IDS.has(bookId) && Number.isInteger(chapter) && chapter >= 1 && chapter <= 150) {
        const refRange =
          verseStart && Number.isInteger(verseStart)
            ? verseEnd && Number.isInteger(verseEnd) && verseEnd > verseStart
              ? `${bookName} ${chapter}:${verseStart}-${verseEnd}`
              : `${bookName} ${chapter}:${verseStart}`
            : `${bookName} ${chapter}`;

        fallbackCitation = {
          bookId,
          chapter,
          verseStart: verseStart && Number.isInteger(verseStart) && verseStart >= 1 ? verseStart : 1,
          ...(verseEnd && Number.isInteger(verseEnd) && verseStart && verseEnd > verseStart
            ? { verseEnd }
            : {}),
          note: `Passage currently open in your reader (${refRange}).`,
        };

        passageBlock = [
          `CURRENT READER PASSAGE CONTEXT (${refRange}, ${bookId} ${chapter}, ${translationId}):`,
          passageText
            ? `Read-only reference text for your understanding (DO NOT quote verbatim in your answer):\n${passageText}`
            : 'No passage text attached; rely on canonical biblical context without quoting verbatim.',
        ].join('\n');
      }
    }

    // Validate optional brief conversation history (last 6 turns max)
    let historyBlock = '';
    if (Array.isArray(body.history) && body.history.length > 0) {
      const turns = body.history
        .slice(-6)
        .filter(
          (t): t is { role: string; text: string } =>
            Boolean(t) &&
            typeof t === 'object' &&
            ((t as { role?: unknown }).role === 'user' || (t as { role?: unknown }).role === 'assistant') &&
            typeof (t as { text?: unknown }).text === 'string'
        )
        .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.text.trim().slice(0, 800)}`);
      if (turns.length > 0) {
        historyBlock = `RECENT CONVERSATION CONTEXT:\n${turns.join('\n')}`;
      }
    }

    // 1. Immediate Crisis Safety Gate (deterministic, never leaves crisis care solely to an LLM)
    const preSafety = detectServerSafety(rawQuestion);
    if (preSafety === 'crisis') {
      res.json({
        title: 'You do not have to carry this alone',
        answerParagraphs: [
          'What you are walking through sounds deeply heavy, and your life and safety matter immensely. While Lampstand can help with Bible study, an AI tool cannot provide the real human care, safety, and presence you deserve right now.',
          'Please reach out right away to a trained crisis counselor, a trusted pastor or elder, a licensed therapist, or someone close to you who can sit with you today. Reaching out for help is an act of courage, not weakness.',
        ],
        citations: [
          {
            bookId: 'PSA',
            chapter: 46,
            verseStart: 1,
            verseEnd: 2,
            note: 'A reminder that God is a present refuge in times of overwhelming trouble.',
          },
          {
            bookId: 'PSA',
            chapter: 23,
            verseStart: 4,
            note: 'Even in the darkest valley, you are not meant to walk alone.',
          },
          {
            bookId: 'PHP',
            chapter: 4,
            verseStart: 6,
            verseEnd: 7,
            note: 'Bringing honest anguish to God alongside trusted human support.',
          },
        ],
        isDisputedTopic: false,
        safetyCategory: 'crisis',
        pastoralEncouragement:
          'Please connect with a crisis counselor (call or text 988 in the US/Canada, or findahelpline.com worldwide) and let a trusted pastor, family member, or counselor know what you are going through today.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server yet. Please check your key in Settings > Secrets.',
      });
      return;
    }

    const userInputParts = [
      passageBlock,
      historyBlock,
      `USER QUESTION:\n${rawQuestion}`,
    ].filter(Boolean);

    try {
      const rawJson = await callGeminiWithRetry(
        getGeminiAi(apiKey),
        userInputParts.join('\n\n'),
        buildSystemInstruction(mode, tradition)
      );

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawJson) as Record<string, unknown>;
      } catch {
        res.status(502).json({
          error: 'Received an unexpected format from the assistant. Please try asking again.',
        });
        return;
      }

      const title =
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim().slice(0, 140)
          : 'Scripture Study Answer';

      const answerParagraphs = Array.isArray(parsed.answerParagraphs)
        ? parsed.answerParagraphs
            .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
            .map((p) => p.trim().slice(0, 2000))
            .slice(0, 6)
        : [];

      if (answerParagraphs.length === 0) {
        res.status(502).json({
          error: 'The assistant returned an empty explanation. Please try rephrasing your question.',
        });
        return;
      }

      let citations = sanitizeCitations(parsed.citations);
      if (citations.length === 0 && fallbackCitation) {
        citations = [fallbackCitation];
      }
      if (citations.length === 0) {
        citations = [
          {
            bookId: 'JHN',
            chapter: 1,
            verseStart: 1,
            verseEnd: 5,
            note: 'Opening anchor passage on God’s Word and light.',
          },
        ];
      }

      const keyTakeaways = Array.isArray(parsed.keyTakeaways)
        ? parsed.keyTakeaways
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .map((t) => t.trim().slice(0, 280))
            .slice(0, 4)
        : undefined;

      const discussionQuestions = Array.isArray(parsed.discussionQuestions)
        ? parsed.discussionQuestions
            .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
            .map((q) => q.trim().slice(0, 300))
            .slice(0, 6)
        : undefined;

      const isDisputedTopic = Boolean(parsed.isDisputedTopic);
      const disputedTopicLabel =
        isDisputedTopic && typeof parsed.disputedTopicLabel === 'string'
          ? parsed.disputedTopicLabel.trim().slice(0, 100)
          : undefined;
      const sharedGround =
        isDisputedTopic && typeof parsed.sharedGround === 'string'
          ? parsed.sharedGround.trim().slice(0, 500)
          : undefined;

      const viewpoints =
        isDisputedTopic && Array.isArray(parsed.viewpoints)
          ? parsed.viewpoints
              .filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === 'object')
              .map((v) => ({
                tradition:
                  typeof v.tradition === 'string' ? v.tradition.trim().slice(0, 80) : 'Christian Tradition',
                summary: typeof v.summary === 'string' ? v.summary.trim().slice(0, 600) : '',
                citations: sanitizeCitations(v.citations).slice(0, 3),
              }))
              .filter((v) => v.summary.length > 0)
              .slice(0, 5)
          : undefined;

      const modelSafety =
        parsed.safetyCategory === 'crisis' || parsed.safetyCategory === 'pastoral_care'
          ? parsed.safetyCategory
          : 'none';
      const finalSafety =
        modelSafety === 'crisis'
          ? 'crisis'
          : preSafety === 'pastoral_care' || modelSafety === 'pastoral_care'
            ? 'pastoral_care'
            : 'none';

      const pastoralEncouragement =
        finalSafety !== 'none'
          ? typeof parsed.pastoralEncouragement === 'string' && parsed.pastoralEncouragement.trim()
            ? parsed.pastoralEncouragement.trim().slice(0, 500)
            : 'Personal and pastoral seasons are best walked through with real people who know and care for you—consider sharing this with a local pastor, trusted mentor, or licensed counselor.'
          : undefined;

      const followUpPrompts = Array.isArray(parsed.followUpPrompts)
        ? parsed.followUpPrompts
            .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
            .map((p) => p.trim().slice(0, 110))
            .slice(0, 3)
        : undefined;

      res.json({
        title,
        answerParagraphs,
        ...(keyTakeaways && keyTakeaways.length > 0 ? { keyTakeaways } : {}),
        citations,
        isDisputedTopic,
        ...(disputedTopicLabel ? { disputedTopicLabel } : {}),
        ...(sharedGround ? { sharedGround } : {}),
        ...(viewpoints && viewpoints.length > 0 ? { viewpoints } : {}),
        ...(discussionQuestions && discussionQuestions.length > 0 ? { discussionQuestions } : {}),
        safetyCategory: finalSafety,
        ...(pastoralEncouragement ? { pastoralEncouragement } : {}),
        ...(followUpPrompts && followUpPrompts.length > 0 ? { followUpPrompts } : {}),
      });
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 500;
      const errMsg = err instanceof Error ? err.message : String(err);

      if (status === 403 || errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error:
            'The Gemini API key could not be verified. Please check your API key in Settings > Secrets.',
        });
        return;
      }
      if (
        status === 429 ||
        errMsg.includes('RESOURCE_EXHAUSTED') ||
        errMsg.includes('429') ||
        errMsg.toLowerCase().includes('rate limit')
      ) {
        res.status(429).json({
          error:
            'Gemini API rate or quota limit reached right now. Please wait a moment and try again, or check your key in Settings > Secrets.',
        });
        return;
      }
      res.status(502).json({
        error: 'Unable to reach the Gemini study assistant right now. Please try again shortly.',
      });
    }
  });

  // Opt-in Gemini illustration angle brainstorming for pastors & Bible study leaders
  const ILLUSTRATION_BRAINSTORM_SCHEMA = {
    type: 'object',
    properties: {
      ideas: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'Memorable, grounded title for the illustration angle (4 to 10 words).',
            },
            category: {
              type: 'string',
              enum: ['story', 'quote', 'metaphor', 'historical', 'personal'],
              description: 'Best fitting illustration category.',
            },
            angleSummary: {
              type: 'string',
              description: 'One concise sentence explaining how this angle illuminates the passage or theme.',
            },
            draftBody: {
              type: 'string',
              description: 'A clear, vivid 3 to 5 sentence sermon-ready illustration draft in plain, pastoral language (NEVER quote verbatim Bible verses).',
            },
            sourceAttribution: {
              type: 'string',
              description: 'Short source note such as Everyday Analogy, Historical Context, or Personal Prompt (never fabricate fake statistics or fake quotes).',
            },
            tags: {
              type: 'array',
              items: { type: 'string' },
              description: '2 to 4 lowercase single-word or hyphenated topic tags.',
            },
            linkedVerseRefs: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  bookId: { type: 'string' },
                  chapter: { type: 'integer' },
                  verseStart: { type: 'integer' },
                  verseEnd: { type: 'integer' },
                },
                required: ['bookId', 'chapter', 'verseStart'],
              },
              description: '1 to 3 canonical USFM Scripture references that Lampstand will render verbatim.',
            },
          },
          required: ['title', 'category', 'angleSummary', 'draftBody', 'tags', 'linkedVerseRefs'],
        },
      },
    },
    required: ['ideas'],
  };

  app.post('/api/illustrations/brainstorm', async (req: Request, res: Response) => {
    const clientKey = req.ip || 'unknown';
    if (!checkAskRateLimit(`ill:${clientKey}`)) {
      res.status(429).json({
        error: 'You have brainstormed several illustration ideas in a row. Please pause briefly and try again.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server yet. Please check Settings > Secrets.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid request payload.' });
      return;
    }

    const theme = typeof body.theme === 'string' ? body.theme.trim().slice(0, 400) : '';
    const bigIdea = typeof body.bigIdea === 'string' ? body.bigIdea.trim().slice(0, 400) : '';
    const audience = typeof body.audience === 'string' ? body.audience.trim().slice(0, 120) : '';
    const preferredCategory =
      typeof body.category === 'string' &&
      ['story', 'quote', 'metaphor', 'historical', 'personal'].includes(body.category)
        ? body.category
        : 'any';

    let passageSummary = '';
    let anchorRef: { bookId: string; chapter: number; verseStart: number; verseEnd?: number } | null = null;
    if (body.passageRef && typeof body.passageRef === 'object') {
      const pr = body.passageRef as Record<string, unknown>;
      const bookId = typeof pr.bookId === 'string' ? pr.bookId.trim().toUpperCase() : '';
      const bookName = typeof pr.bookName === 'string' ? pr.bookName.trim().slice(0, 60) : bookId;
      const chapter = Number(pr.chapter);
      const verseStart = Number(pr.verseStart);
      const verseEnd = pr.verseEnd !== undefined ? Number(pr.verseEnd) : undefined;
      if (
        VALID_BOOK_IDS.has(bookId) &&
        Number.isInteger(chapter) &&
        chapter >= 1 &&
        chapter <= 150 &&
        Number.isInteger(verseStart) &&
        verseStart >= 1 &&
        verseStart <= 176
      ) {
        const cleanEnd =
          verseEnd !== undefined &&
          Number.isInteger(verseEnd) &&
          verseEnd > verseStart &&
          verseEnd <= Math.min(176, verseStart + 25)
            ? verseEnd
            : undefined;
        anchorRef = {
          bookId,
          chapter,
          verseStart,
          ...(cleanEnd ? { verseEnd: cleanEnd } : {}),
        };
        passageSummary = `${bookName} ${chapter}:${verseStart}${cleanEnd ? `-${cleanEnd}` : ''} (${bookId})`;
      }
    }

    if (!theme && !passageSummary && !bigIdea) {
      res.status(400).json({
        error: 'Enter a sermon theme, Big Idea, or Scripture passage to brainstorm illustration angles.',
      });
      return;
    }

    const systemInstruction = [
      'You are a calm, thoughtful homiletics and Bible teaching assistant inside Lampstand.',
      'Your task is to propose 3 distinct, fresh, congregation-ready sermon illustration angles or analogies for a pastor or Bible study leader.',
      '',
      'NON-NEGOTIABLE INTEGRITY RULES:',
      '1. NEVER quote, transcribe, or fabricate verbatim Bible verse text inside title, angleSummary, or draftBody. Lampstand renders Scripture verbatim from its public-domain Bible layer using your linkedVerseRefs.',
      '2. NEVER invent fake historical facts, fake statistics, or apocryphal celebrity quotes. Prefer vivid everyday metaphors, grounded biblical-world context, honest personal-reflection prompts the preacher can adapt, or well-established classic imagery.',
      '3. Keep tone warm, dignified, concrete, and free of clichés or manipulation. Each idea should genuinely clarify the biblical truth rather than distract from it.',
      '4. Vary the 3 ideas (e.g., an everyday metaphor, a relatable human-scene story or personal prompt, and a historical/cultural angle) unless the user requested a specific category.',
      '5. Always return valid JSON matching the schema with 1 to 3 accurate canonical USFM bookId references in linkedVerseRefs.',
    ].join('\n');

    const promptParts = [
      passageSummary ? `Scripture anchor: ${passageSummary}` : '',
      theme ? `Sermon topic or tension: ${theme}` : '',
      bigIdea ? `Sermon Big Idea: ${bigIdea}` : '',
      audience ? `Congregation / audience context: ${audience}` : '',
      preferredCategory !== 'any'
        ? `Preferred illustration style: ${preferredCategory} (lead with this style, keeping variety across the 3 ideas).`
        : 'Provide 3 varied illustration angles (e.g., metaphor, story/personal prompt, historical/cultural).',
    ].filter(Boolean);

    try {
      const interaction = await getGeminiAi(apiKey).interactions.create({
        model: 'gemini-helium',
        input: promptParts.join('\n'),
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ILLUSTRATION_BRAINSTORM_SCHEMA,
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawJson) as { ideas?: unknown };
      const rawIdeas = Array.isArray(parsed.ideas) ? parsed.ideas : [];
      const allowedCategories = new Set(['story', 'quote', 'metaphor', 'historical', 'personal']);

      const ideas = rawIdeas
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .slice(0, 3)
        .map((item) => {
          const cleanRefs = sanitizeCitations(
            Array.isArray(item.linkedVerseRefs)
              ? item.linkedVerseRefs.map((r) =>
                  r && typeof r === 'object' ? { ...(r as Record<string, unknown>), note: 'Anchor' } : r
                )
              : []
          ).map(({ bookId, chapter, verseStart, verseEnd }) => ({
            bookId,
            chapter,
            verseStart,
            ...(verseEnd ? { verseEnd } : {}),
          }));

          if (cleanRefs.length === 0 && anchorRef) {
            cleanRefs.push(anchorRef);
          }

          const rawCat = typeof item.category === 'string' ? item.category.trim().toLowerCase() : 'metaphor';
          const tags = Array.isArray(item.tags)
            ? item.tags
                .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
                .map((t) => t.trim().toLowerCase().replace(/^#+/, '').slice(0, 40))
                .slice(0, 6)
            : [];

          return {
            title:
              typeof item.title === 'string' && item.title.trim()
                ? item.title.trim().slice(0, 140)
                : 'Illustration Angle',
            category: allowedCategories.has(rawCat) ? rawCat : 'metaphor',
            angleSummary:
              typeof item.angleSummary === 'string' ? item.angleSummary.trim().slice(0, 260) : '',
            draftBody:
              typeof item.draftBody === 'string' ? item.draftBody.trim().slice(0, 2500) : '',
            sourceAttribution:
              typeof item.sourceAttribution === 'string' && item.sourceAttribution.trim()
                ? item.sourceAttribution.trim().slice(0, 120)
                : 'Gemini Brainstorm (Adapt in your own voice)',
            tags,
            linkedVerseRefs: cleanRefs.slice(0, 3),
          };
        })
        .filter((idea) => idea.draftBody.length > 0);

      if (ideas.length === 0) {
        res.status(502).json({ error: 'Could not generate illustration angles right now. Try rephrasing your theme.' });
        return;
      }

      res.json({ ideas });
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 500;
      const errMsg = err instanceof Error ? err.message : String(err);

      if (status === 403 || errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error: 'The Gemini API key could not be verified. Please check Settings > Secrets.',
        });
        return;
      }
      if (status === 429 || errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
        res.status(429).json({
          error: 'Gemini API quota or rate limit reached right now. Please wait a moment and try again.',
        });
        return;
      }
      res.status(502).json({
        error: 'Unable to reach Gemini right now. Please try again shortly.',
      });
    }
  });

  const DISCUSSION_GUIDE_SCHEMA = {
    type: 'object',
    properties: {
      icebreaker: {
        type: 'string',
        description: 'Warm, approachable opening question anyone in a small group can answer.',
      },
      passageOverview: {
        type: 'string',
        description:
          '2 to 3 sentence plain-language summary of how the sermon passage flows, without quoting Scripture verbatim.',
      },
      observationQuestions: {
        type: 'array',
        items: { type: 'string' },
        description: '2 to 3 questions helping the group notice what the passage says.',
      },
      interpretationQuestions: {
        type: 'array',
        items: { type: 'string' },
        description: '2 to 3 questions exploring meaning, context, and the Big Idea.',
      },
      applicationQuestions: {
        type: 'array',
        items: { type: 'string' },
        description: '2 to 3 practical questions for living out the passage this week.',
      },
      prayerPrompts: {
        type: 'array',
        items: { type: 'string' },
        description: '2 short, warm prayer prompts closing the group gathering.',
      },
      relatedVerseRefs: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            bookId: { type: 'string' },
            chapter: { type: 'integer' },
            verseStart: { type: 'integer' },
            verseEnd: { type: 'integer' },
          },
          required: ['bookId', 'chapter', 'verseStart'],
        },
        description: '1 to 3 supporting canonical 3-letter USFM Scripture references.',
      },
    },
    required: [
      'icebreaker',
      'passageOverview',
      'observationQuestions',
      'interpretationQuestions',
      'applicationQuestions',
      'prayerPrompts',
      'relatedVerseRefs',
    ],
  };

  app.post('/api/sermons/discussion-guide', async (req: Request, res: Response) => {
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.ip) || 'unknown';

    if (!checkAskRateLimit(`guide:${clientIp}`)) {
      res.status(429).json({
        error: 'Too many requests right now. Please pause a minute and try again.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
    const bigIdea = typeof body.bigIdea === 'string' ? body.bigIdea.trim().slice(0, 600) : '';
    const passageLabel =
      typeof body.passageLabel === 'string' ? body.passageLabel.trim().slice(0, 120) : '';
    const points = Array.isArray(body.points)
      ? body.points
          .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
          .map((p) => p.trim().slice(0, 220))
          .slice(0, 8)
      : [];

    if (!title && !bigIdea && !passageLabel) {
      res.status(400).json({
        error: 'Provide a sermon title, Big Idea, or Scripture passage to draft a discussion guide.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'Gemini is not configured on this server yet. Please check Settings > Secrets.',
      });
      return;
    }

    try {
      const ai = getGeminiAi(apiKey);
      const userPrompt = [
        title ? `Sermon title: ${title}` : '',
        passageLabel ? `Primary Scripture passage: ${passageLabel}` : '',
        bigIdea ? `Big Idea: ${bigIdea}` : '',
        points.length > 0 ? `Main points & applications:\n- ${points.join('\n- ')}` : '',
        'Draft a warm, practical 1-page small-group Bible study discussion guide based on this sermon.',
      ]
        .filter(Boolean)
        .join('\n');

      const systemInstruction = [
        'You are a calm, pastorally wise small-group study curriculum helper inside Lampstand.',
        'NON-NEGOTIABLE RULES:',
        '1. NEVER quote, transcribe, or fabricate verbatim Bible verse text anywhere in the JSON fields. Lampstand renders verbatim Scripture separately from its public-domain Bible layer.',
        '2. Keep questions open-ended, clear, conversational, and free of seminary jargon so both newcomers and seasoned believers feel welcome.',
        '3. Follow the Observation -> Interpretation -> Application -> Prayer rhythm cleanly.',
        '4. Return strictly valid JSON matching the requested schema.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: userPrompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: DISCUSSION_GUIDE_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim() ?? '';
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const cleanList = (val: unknown, max: number): string[] =>
        Array.isArray(val)
          ? val
              .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
              .map((s) => s.trim().slice(0, 320))
              .slice(0, max)
          : [];

      const relatedVerseRefs = sanitizeCitations(
        Array.isArray(parsed.relatedVerseRefs)
          ? parsed.relatedVerseRefs.map((r) =>
              r && typeof r === 'object' ? { ...(r as Record<string, unknown>), note: 'Related' } : r
            )
          : []
      )
        .map(({ bookId, chapter, verseStart, verseEnd }) => ({
          bookId,
          chapter,
          verseStart,
          ...(verseEnd ? { verseEnd } : {}),
        }))
        .slice(0, 3);

      res.json({
        guide: {
          icebreaker:
            typeof parsed.icebreaker === 'string' ? parsed.icebreaker.trim().slice(0, 360) : '',
          passageOverview:
            typeof parsed.passageOverview === 'string'
              ? parsed.passageOverview.trim().slice(0, 600)
              : '',
          observationQuestions: cleanList(parsed.observationQuestions, 4),
          interpretationQuestions: cleanList(parsed.interpretationQuestions, 4),
          applicationQuestions: cleanList(parsed.applicationQuestions, 4),
          prayerPrompts: cleanList(parsed.prayerPrompts, 3),
          relatedVerseRefs,
        },
      });
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 500;
      const errMsg = err instanceof Error ? err.message : String(err);

      if (status === 403 || errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error: 'The Gemini API key could not be verified. Please check Settings > Secrets.',
        });
        return;
      }
      if (status === 429 || errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
        res.status(429).json({
          error: 'Gemini API quota or rate limit reached right now. Please wait a moment and try again.',
        });
        return;
      }
      res.status(502).json({
        error: 'Unable to reach Gemini right now. You can still use or edit the local guide below.',
      });
    }
  });

  // Public-domain Full Bible Scripture proxy (all 66 books, 1,189 chapters across WEB, KJV, BSB)
  app.get('/api/scripture/:translation/:bookId/:chapter', async (req: Request, res: Response) => {
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.ip) || 'unknown';

    if (!checkScriptureRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many Scripture requests. Please pause briefly and try again.' });
      return;
    }

    const rawTranslation = String(req.params.translation || '').toUpperCase();
    const upstreamTranslation = SCRIPTURE_TRANSLATION_MAP[rawTranslation];
    if (!upstreamTranslation) {
      res.status(400).json({ error: 'Unsupported translation. Use WEB, KJV, or BSB.' });
      return;
    }

    const rawBookId = String(req.params.bookId || '').toUpperCase();
    const maxChapters = CANON_CHAPTER_COUNTS[rawBookId];
    if (!maxChapters) {
      res.status(400).json({ error: 'Invalid canonical book ID.' });
      return;
    }

    const chapterNum = Number(req.params.chapter);
    if (!Number.isInteger(chapterNum) || chapterNum < 1 || chapterNum > maxChapters) {
      res.status(400).json({ error: `Chapter must be between 1 and ${maxChapters} for ${rawBookId}.` });
      return;
    }

    const cacheKey = `${rawTranslation}:${rawBookId}.${chapterNum}`;
    const cached = scriptureCache.get(cacheKey);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.json({
        translationId: rawTranslation,
        bookId: rawBookId,
        chapter: chapterNum,
        verses: cached,
        cached: true,
      });
      return;
    }

    try {
      // Strictly constructed URL using only allowlisted canonical identifiers
      const upstreamUrl = `https://bible.helloao.org/api/${upstreamTranslation}/${rawBookId}/${chapterNum}.json`;
      const upstreamRes = await fetch(upstreamUrl, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Lampstand-Bible-Reader/1.0',
        },
        signal: AbortSignal.timeout(10_000),
      });

      if (!upstreamRes.ok) {
        res.status(502).json({ error: 'Unable to load this chapter from the public-domain Bible library right now.' });
        return;
      }

      const rawJson = (await upstreamRes.json()) as unknown;
      const verses = parseHelloAoChapter(rawJson);
      if (verses.length === 0) {
        res.status(404).json({ error: 'Chapter text was not found in the public-domain source.' });
        return;
      }

      if (scriptureCache.size >= SCRIPTURE_CACHE_MAX_ITEMS) {
        const oldestKey = scriptureCache.keys().next().value;
        if (oldestKey) scriptureCache.delete(oldestKey);
      }
      scriptureCache.set(cacheKey, verses);

      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.json({
        translationId: rawTranslation,
        bookId: rawBookId,
        chapter: chapterNum,
        verses,
        cached: false,
      });
    } catch {
      res.status(502).json({ error: 'Unable to reach the public-domain Bible library right now. Please try again.' });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`Lampstand server listening on http://${HOST}:${PORT}`);
  });

  server.on('error', (err) => {
    console.error('Lampstand server failed to bind:', err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Lampstand server failed to start:', err);
  process.exit(1);
});
