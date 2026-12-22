// Language detection for transcripts / text messages (spec 6.6).
import { normalizeText, tokenize } from '../utils/text.js';
import { DEVANAGARI_RE } from './translit.js';

const WHISPER = {
  urdu: 'ur', ur: 'ur', punjabi: 'pa', pa: 'pa', pashto: 'ps', ps: 'ps', sindhi: 'sd', sd: 'sd',
  english: 'en', en: 'en', hindi: 'hi', hi: 'hi',
  saraiki: 'skr', skr: 'skr', balochi: 'bal', baluchi: 'bal', bal: 'bal',
};

export function mapWhisperLanguage(name) {
  if (!name) return null;
  return WHISPER[String(name).trim().toLowerCase()] ?? null;
}

const SINDHI_RE = /[ٻڀٽٿٺڄڃڇڊڌڍڏڦڪڳڱ]/;
const PASHTO_RE = /[ټډړږښځڅڼېۍګ]/;
// Saraiki shares ٻ ڄ ڳ with Sindhi but writes ٹ ڈ like Urdu and has its own ݙ; Sindhi has letters Saraiki lacks.
const SARAIKI_ONLY_RE = /[ݙݨ]/;
const SARAIKI_SHARED_RE = /[ٻڄڳ]/;
const SINDHI_ONLY_RE = /[ڪٽٿٺڀڃڇڊڌڍڏڦڱ]/;
// Balochi: modern orthography uses ۏ; a few very common words as a second signal.
const BALOCHI_RE = /ۏ/;
const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

const norm = (arr) => new Set(arr.map((w) => normalizeText(w)));
const PA_WORDS = norm(['نوں', 'دا', 'دی', 'دے', 'اے', 'ویچیا', 'کیتا', 'کیتے', 'دسو', 'تسی', 'ساڈا', 'اج', 'نئیں', 'دتا']);
const UR_WORDS = norm(['کا', 'کی', 'کے', 'ہے', 'آج']);
const SKR_WORDS = norm(['میکوں', 'تساں', 'ساݙا', 'گھدا', 'ہِن', 'کیتے', 'ویچی', 'ݙسو', 'اڄ']);
const BAL_WORDS = norm(['مروچی', 'مرۏچی', 'منی', 'بها کرت', 'زرت', 'گپت', 'کرت']);
const ROMAN_MARKERS = norm([
  'hai', 'hain', 'ka', 'ki', 'ke', 'ko', 'ne', 'se', 'kal', 'aaj', 'aj', 'hazar', 'hazaar', 'lakh', 'rupay', 'batao',
  'diye', 'diya', 'kiye', 'karo', 'wapas', 'udhaar', 'udhar', 'kharcha', 'becha', 'bechi', 'khareeda', 'kaam', 'haan',
  'nahi', 'mein', 'hisaab', 'nu', 'vechya', 'kitte', 'dasso',
  'bechay', 'beche', 'bechain', 'kharidi', 'khareedi', 'bacha', 'bachi', 'bache', 'rupaye', 'rupye', 'kitna', 'kitni',
  'kitne', 'cheeni', 'chawal', 'atta', 'kilo', 'bori', 'stock', 'rate', 'zubaan', 'daalo', 'kar', 'do',
]);

export function detectLanguage(text, { sttLanguage = null, fallback = 'roman-ur' } = {}) {
  const raw = text == null ? '' : String(text);
  if (!raw.trim()) return fallback;
  if (DEVANAGARI_RE.test(raw)) return 'hi';

  if (ARABIC_RE.test(raw)) {
    const hinted = mapWhisperLanguage(sttLanguage);
    if (SARAIKI_ONLY_RE.test(raw) || (SARAIKI_SHARED_RE.test(raw) && !SINDHI_ONLY_RE.test(raw))) return 'skr';
    if (SINDHI_RE.test(raw)) return 'sd';
    if (PASHTO_RE.test(raw)) return 'ps';
    if (BALOCHI_RE.test(raw)) return 'bal';
    if (hinted === 'pa' || hinted === 'ps' || hinted === 'sd' || hinted === 'skr' || hinted === 'bal') return hinted;
    const tokens = tokenize(raw);
    const joined = ` ${tokens.join(' ')} `;
    const hits = (set) => [...set].filter((w) => joined.includes(` ${w} `)).length;
    if (hits(BAL_WORDS) >= 1 && hits(BAL_WORDS) >= hits(SKR_WORDS)) return 'bal';
    if (hits(SKR_WORDS) >= 2) return 'skr';
    let score = 0;
    for (const t of tokens) {
      if (PA_WORDS.has(t)) score++;
      if (UR_WORDS.has(t)) score--;
    }
    return score >= 2 ? 'pa' : 'ur';
  }

  const tokens = tokenize(raw);
  // 'sale hui' counts as a marker phrase; 'hui' on its own is also a strong Roman Urdu signal.
  if (tokens.some((t) => ROMAN_MARKERS.has(t)) || (tokens.includes('sale') && tokens.includes('hui'))) return 'roman-ur';
  const alpha = tokens.filter((t) => /[a-z]/.test(t));
  if (alpha.length >= 2) return 'en';
  return fallback;
}
