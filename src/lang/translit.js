// Devanagari (Hindi) -> Roman transliteration, tuned so the output matches the Roman Urdu lexicon:
// "आज 10 किलो चीनी बेची" -> "aj 10 kilo chini bechi". Hindi and Urdu share most everyday words, so a Hindi
// message parsed this way goes through the same rules as Roman Urdu. Long vowels are written short on purpose
// (आ -> a, ई -> i) because that is how the lexicon spells them ("becha", "kharida", "batao").

const VOWELS = {
  'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
  'ऑ': 'o', 'ऍ': 'e',
};
const MATRAS = {
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e',
};
const CONSONANTS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'w', 'श': 'sh',
  'ष': 'sh', 'स': 's', 'ह': 'h', 'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f',
  'य़': 'y',
};
const NUKTA_FORMS = { 'क': 'q', 'ख': 'kh', 'ग': 'gh', 'ज': 'z', 'ड': 'r', 'ढ': 'rh', 'फ': 'f', 'य': 'y' };
const VIRAMA = '्';
const NUKTA = '़';
const NASAL = new Set(['ं', 'ँ']);
const VISARGA = 'ः';

export const DEVANAGARI_RE = /[\u0900-\u097F]/;

// One word -> units [{ c, v, inherent }] (c = consonant, v = vowel sound), then schwa deletion.
function word(w) {
  const units = [];
  const chars = [...w];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch >= '०' && ch <= '९') {
      units.push({ raw: String(ch.charCodeAt(0) - 0x0966) });
    } else if (CONSONANTS[ch] !== undefined) {
      let c = CONSONANTS[ch];
      if (chars[i + 1] === NUKTA) {
        c = NUKTA_FORMS[ch] ?? c;
        i++;
      }
      const next = chars[i + 1];
      if (next === VIRAMA) {
        units.push({ c, v: '', inherent: false });
        i++;
      } else if (MATRAS[next] !== undefined) {
        units.push({ c, v: MATRAS[next], inherent: false });
        i++;
      } else {
        units.push({ c, v: 'a', inherent: true });
      }
    } else if (VOWELS[ch] !== undefined) {
      units.push({ c: '', v: VOWELS[ch], inherent: false });
    } else if (NASAL.has(ch)) {
      const last = units.at(-1);
      if (last && !last.raw) last.v += 'n';
    } else if (ch === VISARGA) {
      const last = units.at(-1);
      if (last && !last.raw) last.v += 'h';
    } else {
      units.push({ raw: ch });
    }
  }

  // Schwa deletion: drop a word-final inherent "a", then any inherent "a" between a vowel and a consonant+vowel
  // (कितनी: ki-ta-ni -> kitni). Scanning right to left and skipping one unit avoids deleting two in a row.
  const letters = units.filter((u) => !u.raw);
  const last = letters.at(-1);
  if (last && last.inherent && letters.length > 1) last.v = '';
  for (let i = letters.length - 2; i >= 1; i--) {
    const u = letters[i];
    const prev = letters[i - 1];
    const next = letters[i + 1];
    if (u.inherent && u.v === 'a' && prev.v !== '' && next.c && next.v !== '') {
      u.v = '';
      i--;
    }
  }
  return units.map((u) => (u.raw !== undefined ? u.raw : u.c + u.v)).join('');
}

export function transliterateDevanagari(text) {
  const s = String(text ?? '');
  if (!DEVANAGARI_RE.test(s)) return s;
  return s.replace(/[\u0900-\u097F]+/g, (w) => word(w)).replace('।', '.');
}
