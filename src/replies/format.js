import { formatRs } from '../utils/money.js';

export { formatRs };

// Labels are Roman Urdu for every language except Urdu, which gets Urdu script.
// NOTE: pa/ps/sd and en use these Roman Urdu labels too, as 6.14 specifies.
const INTENT_LABELS = {
  record_sale: { roman: 'Sale', ur: 'فروخت' },
  record_purchase: { roman: 'Khareedari', ur: 'خریداری' },
  record_expense: { roman: 'Kharcha', ur: 'خرچہ' },
  payment_received: { roman: 'Wusooli', ur: 'وصولی' },
  payment_made: { roman: 'Adaigi', ur: 'ادائیگی' },
  credit_given: { roman: 'Udhaar diya', ur: 'ادھار دیا' },
  credit_taken: { roman: 'Udhaar liya', ur: 'ادھار لیا' },
  add_staff: { roman: 'Naya mulazim', ur: 'نیا ملازم' },
  assign_task: { roman: 'Kaam', ur: 'کام' },
  complete_task: { roman: 'Kaam mukammal', ur: 'کام مکمل' },
  undo_last: { roman: 'Aakhri entry cancel', ur: 'آخری اندراج منسوخ' },
  add_stock: { roman: 'Stock mein izafa', ur: 'سٹاک میں اضافہ' },
  remove_stock: { roman: 'Stock mein kami', ur: 'سٹاک میں کمی' },
  set_stock: { roman: 'Stock update', ur: 'سٹاک اپڈیٹ' },
  set_price: { roman: 'Rate', ur: 'ریٹ' },
  set_language: { roman: 'Zubaan', ur: 'زبان' },
};

// Hindi labels (Devanagari), used by the hi templates.
const HI_LABELS = {
  record_sale: 'बिक्री', record_purchase: 'खरीदारी', record_expense: 'खर्चा', payment_received: 'वसूली',
  payment_made: 'अदायगी', credit_given: 'उधार दिया', credit_taken: 'उधार लिया', add_staff: 'नया कर्मचारी',
  assign_task: 'काम', complete_task: 'काम पूरा', undo_last: 'आखिरी एंट्री रद्द', add_stock: 'स्टॉक में बढ़त',
  remove_stock: 'स्टॉक में कमी', set_stock: 'स्टॉक अपडेट', set_price: 'रेट', set_language: 'भाषा',
};

// Ledger transaction type -> intent, used by the undo reply.
const TXN_TYPE_INTENTS = {
  sale: 'record_sale',
  purchase: 'record_purchase',
  expense: 'record_expense',
  payment_in: 'payment_received',
  payment_out: 'payment_made',
  credit_given: 'credit_given',
  credit_taken: 'credit_taken',
};

const MISSING_LABELS = {
  amount: { roman: 'raqam', ur: 'رقم' },
  contactName: { roman: 'kis ka naam', ur: 'نام' },
  staffName: { roman: 'mulazim ka naam', ur: 'ملازم کا نام' },
  staffPhone: { roman: 'mobile number (03XX-XXXXXXX)', ur: 'موبائل نمبر' },
  taskDescription: { roman: 'kaam ki tafseel', ur: 'کام کی تفصیل' },
  taskRef: { roman: 'task number', ur: 'کام کا نمبر' },
  item: { roman: 'kis cheez ka (naam)', ur: 'کس چیز کا (نام)' },
  quantity: { roman: 'kitna maal (jaise "10 kilo")', ur: 'کتنا مال (جیسے "10 کلو")' },
  unitPrice: { roman: 'rate (jaise "180 rupay kilo")', ur: 'ریٹ (جیسے "180 روپے کلو")' },
  replyLanguage: { roman: 'kaun si zubaan', ur: 'کون سی زبان' },
  amountOrRate: { roman: 'kul raqam (jaise "1800") ya rate (jaise "180 rupay kilo")', ur: 'کل رقم (جیسے "1800") یا ریٹ (جیسے "180 روپے کلو")' },
};

const MISSING_EN = {
  amount: 'the amount', contactName: 'the person\'s name', staffName: 'the staff member\'s name',
  staffPhone: 'a mobile number (03XX-XXXXXXX)', taskDescription: 'what the work is', taskRef: 'the task number',
  item: 'which item', quantity: 'how much (e.g. "10 kg")', unitPrice: 'the rate (e.g. "180 per kg")',
  replyLanguage: 'which language', amountOrRate: 'the total (e.g. "1800") or the rate (e.g. "180 per kg")',
};
const MISSING_HI = {
  amount: 'रकम', contactName: 'किसका नाम', staffName: 'कर्मचारी का नाम', staffPhone: 'मोबाइल नंबर',
  taskDescription: 'काम क्या है', taskRef: 'काम का नंबर', item: 'किस चीज़ का', quantity: 'कितना माल (जैसे "10 किलो")',
  unitPrice: 'रेट (जैसे "180 रुपये किलो")', replyLanguage: 'कौन सी भाषा',
  amountOrRate: 'कुल रकम (जैसे "1800") या रेट (जैसे "180 रुपये किलो")',
};

const UNIT_LABELS = {
  kg: { roman: 'kilo', ur: 'کلو', hi: 'किलो', en: 'kg' },
  gram: { roman: 'gram', ur: 'گرام', hi: 'ग्राम', en: 'g' },
  maund: { roman: 'man', ur: 'من', hi: 'मन', en: 'maund' },
  ton: { roman: 'ton', ur: 'ٹن', hi: 'टन', en: 'ton' },
  bori: { roman: 'bori', ur: 'بوری', hi: 'बोरी', en: 'bags' },
  bag: { roman: 'bag', ur: 'بیگ', hi: 'बैग', en: 'bags' },
  piece: { roman: 'adad', ur: 'عدد', hi: 'नग', en: 'pieces' },
  dozen: { roman: 'darjan', ur: 'درجن', hi: 'दर्जन', en: 'dozen' },
  carton: { roman: 'dabba', ur: 'ڈبے', hi: 'डिब्बे', en: 'cartons' },
  packet: { roman: 'packet', ur: 'پیکٹ', hi: 'पैकेट', en: 'packets' },
  litre: { roman: 'litre', ur: 'لیٹر', hi: 'लीटर', en: 'litres' },
  ml: { roman: 'ml', ur: 'ملی لیٹر', hi: 'मिली', en: 'ml' },
  feet: { roman: 'fut', ur: 'فٹ', hi: 'फुट', en: 'feet' },
};

const LANGUAGE_DISPLAY = {
  ur: { roman: 'Urdu', ur: 'اردو', hi: 'उर्दू', en: 'Urdu' },
  'roman-ur': { roman: 'Roman Urdu', ur: 'رومن اردو', hi: 'रोमन उर्दू', en: 'Roman Urdu' },
  pa: { roman: 'Punjabi', ur: 'پنجابی', hi: 'पंजाबी', en: 'Punjabi' },
  ps: { roman: 'Pashto', ur: 'پشتو', hi: 'पश्तो', en: 'Pashto' },
  sd: { roman: 'Sindhi', ur: 'سندھی', hi: 'सिंधी', en: 'Sindhi' },
  skr: { roman: 'Saraiki', ur: 'سرائیکی', hi: 'सराइकी', en: 'Saraiki' },
  bal: { roman: 'Balochi', ur: 'بلوچی', hi: 'बलोची', en: 'Balochi' },
  hi: { roman: 'Hindi', ur: 'ہندی', hi: 'हिंदी', en: 'Hindi' },
  en: { roman: 'English', ur: 'انگریزی', hi: 'अंग्रेज़ी', en: 'English' },
};

// Which column of a label table a reply language reads: Urdu script, Hindi, English or Roman Urdu.
function column(lang) {
  if (lang === 'ur' || lang === 'pa' || lang === 'skr' || lang === 'bal' || lang === 'ps' || lang === 'sd') return 'ur';
  if (lang === 'hi') return 'hi';
  if (lang === 'en') return 'en';
  return 'roman';
}

const PERIOD_LABELS = {
  today: { roman: 'Aaj', ur: 'آج' },
  yesterday: { roman: 'Kal', ur: 'کل' },
  week: { roman: 'Is hafte', ur: 'اس ہفتے' },
  month: { roman: 'Is mahine', ur: 'اس مہینے' },
};

function pick(table, key, lang) {
  const entry = table[key];
  if (!entry) return key ?? '';
  return lang === 'ur' ? entry.ur : entry.roman;
}

// intent + lang -> label. Only 'ur' gets Urdu script; every other language uses the Roman Urdu label.
export function intentLabel(intent, lang = 'roman-ur') {
  if (lang === 'hi' && HI_LABELS[intent]) return HI_LABELS[intent];
  return pick(INTENT_LABELS, intent, lang);
}

export function intentForTxnType(type) {
  return TXN_TYPE_INTENTS[type] ?? null;
}

// Label for a missing entity field, used by the missing_info reply.
export function missingLabel(field, lang = 'roman-ur') {
  if (lang === 'en' && MISSING_EN[field]) return MISSING_EN[field];
  if (lang === 'hi' && MISSING_HI[field]) return MISSING_HI[field];
  return pick(MISSING_LABELS, field, lang);
}

// Missing fields of a missing_info reply; a sale/purchase of a named item can be answered with a total or a rate.
export function missingFields(d = {}) {
  const fields = [...(d.missing ?? [])];
  const trade = d.intent === 'record_sale' || d.intent === 'record_purchase';
  return trade && present(d.item) ? fields.map((f) => (f === 'amount' ? 'amountOrRate' : f)) : fields;
}

export function unitLabel(unit, lang = 'roman-ur') {
  if (!present(unit)) return '';
  return UNIT_LABELS[unit]?.[column(lang)] ?? unit;
}

// "10 kilo", "40 من", "3 bags"; quantities keep up to 3 decimals.
export function qty(quantity, unit, lang = 'roman-ur') {
  const n = Math.round(Number(quantity) * 1000) / 1000;
  return [n, unitLabel(unit, lang)].filter(present).join(' ');
}

export function languageName(code, lang = 'roman-ur') {
  return LANGUAGE_DISPLAY[code]?.[column(lang)] ?? code;
}

// " (rate Rs 180 fi kilo)" when the per-unit price is known.
export function rateText(d, lang = 'roman-ur') {
  if (!present(d.unitPrice)) return '';
  const per = present(d.unit) ? unitLabel(d.unit, lang) : '';
  const rs = formatRs(d.unitPrice);
  switch (column(lang)) {
    case 'ur': return ` (ریٹ ${rs}${per ? ` فی ${per}` : ''})`;
    case 'hi': return ` (रेट ${rs}${per ? ` प्रति ${per}` : ''})`;
    case 'en': return ` (at ${rs}${per ? ` per ${per}` : ''})`;
    default: return ` (rate ${rs}${per ? ` fi ${per}` : ''})`;
  }
}

// One sentence about the stock after a sale, purchase or stock change; '' when nothing is tracked.
export function stockLine(s, lang = 'roman-ur') {
  if (!s || !present(s.item)) return '';
  const left = qty(s.stock, s.unit, lang);
  const c = column(lang);
  if (s.negative) {
    if (c === 'ur') return `دھیان دیں: ${s.item} کا سٹاک منفی ہے (${left})۔ پہلے سٹاک درج کریں، جیسے "${s.item} 50 کلو سٹاک میں ڈالو"۔`;
    if (c === 'hi') return `ध्यान दें: ${s.item} का स्टॉक माइनस में है (${left})। पहले स्टॉक दर्ज करें।`;
    if (c === 'en') return `Note: ${s.item} stock is below zero (${left}). Add stock first, e.g. "add 50 kg ${s.item} to stock".`;
    return `Dhyan dein: ${s.item} ka stock minus mein hai (${left}). Pehle stock darj karein, jaise "${s.item} 50 kilo stock mein daalo".`;
  }
  if (s.low) {
    if (c === 'ur') return `${s.item} کا سٹاک ختم ہونے والا ہے: ${left} باقی۔`;
    if (c === 'hi') return `${s.item} का स्टॉक खत्म होने वाला है: ${left} बाकी।`;
    if (c === 'en') return `${s.item} is running out: ${left} left.`;
    return `${s.item} ka stock khatam hone wala hai: ${left} baqi.`;
  }
  if (c === 'ur') return `${s.item} کا سٹاک: ${left} باقی۔`;
  if (c === 'hi') return `${s.item} का स्टॉक: ${left} बाकी।`;
  if (c === 'en') return `${s.item} in stock: ${left}.`;
  return `${s.item} ka stock: ${left} baqi.`;
}

// Label for a report period (today|yesterday|week|month).
export function periodLabel(period, lang = 'roman-ur') {
  return pick(PERIOD_LABELS, period, lang);
}

// True when a value should appear in a reply (null, undefined and '' are omitted; 0 is kept).
export function present(value) {
  return value !== null && value !== undefined && value !== '';
}

// '20 bori cement' style phrase from quantity, unit and item; '' when all are absent.
export function itemPhrase(d = {}) {
  return [d.quantity, d.unit, d.item].filter(present).join(' ');
}

// 'YYYY-MM-DD' -> 'DD-MM-YYYY'. Other input is returned as text.
// NOTE: digits stay ASCII in every language, matching formatRs.
export function formatDate(dateStr, lang = 'roman-ur') {
  void lang;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr ?? ''));
  return m ? `${m[3]}-${m[2]}-${m[1]}` : String(dateStr ?? '');
}

// One sentence about a contact balance. balance > 0 means the contact owes us; < 0 means we owe them.
export function balanceLine(name, balance, lang = 'roman-ur') {
  const amount = Math.abs(Number(balance));
  const rs = formatRs(amount);
  const n = Number(balance);

  if (lang === 'ur') {
    if (n > 0) return `${name} کے ذمے ${rs} باقی ہیں۔`;
    if (n < 0) return `آپ نے ${name} کو ${rs} دینے ہیں۔`;
    return `${name} کا حساب برابر ہے۔`;
  }
  if (lang === 'en') {
    if (n > 0) return `${name} owes you ${rs}.`;
    if (n < 0) return `You owe ${name} ${rs}.`;
    return `${name}'s account is settled.`;
  }
  // roman-ur, and the fallback for any other language
  if (n > 0) return `${name} ne aap ko ${rs} dene hain.`;
  if (n < 0) return `Aap ne ${name} ko ${rs} dene hain.`;
  return `${name} ka hisaab barabar hai.`;
}
