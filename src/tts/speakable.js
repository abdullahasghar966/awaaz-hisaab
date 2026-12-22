// Turns a WhatsApp reply into text that sounds right when read aloud: "Rs 1,800" -> "1800 rupay",
// "#12" -> "number 12", "kg" -> "kilo", list lines -> sentences. Digits stay digits; TTS voices read them natively.
const RUPEES = {
  ur: 'روپے', pa: 'روپے', skr: 'روپے', bal: 'روپے', ps: 'روپۍ', sd: 'رپيا', hi: 'रुपये', en: 'rupees', 'roman-ur': 'rupay',
};
const NUMBER = { ur: 'نمبر', pa: 'نمبر', skr: 'نمبر', bal: 'نمبر', ps: 'نمبر', sd: 'نمبر', hi: 'नंबर', en: 'number', 'roman-ur': 'number' };
const KILO = { ur: 'کلو', pa: 'کلو', skr: 'کلو', bal: 'کلو', ps: 'کیلو', sd: 'ڪلو', hi: 'किलो', en: 'kilo', 'roman-ur': 'kilo' };

const ARABIC_SCRIPT = new Set(['ur', 'pa', 'skr', 'bal', 'ps', 'sd']);

export function speakable(text, lang = 'roman-ur') {
  const rs = RUPEES[lang] ?? RUPEES['roman-ur'];
  return String(text ?? '')
    .replace(/Rs\s?(-?)([\d,]+(?:\.\d+)?)/g, (_, minus, n) => `${minus ? 'minus ' : ''}${n.replace(/,/g, '')} ${rs}`)
    .replace(/#(\d+)/g, (_, n) => `${NUMBER[lang] ?? 'number'} ${n}`)
    .replace(/\bkg\b/g, KILO[lang] ?? 'kilo')
    .replace(/[*_"“”]/g, '')
    .replace(/^\s*-\s*/gm, '')
    .replace(/\s*\n+\s*/g, ARABIC_SCRIPT.has(lang) ? '۔ ' : '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
