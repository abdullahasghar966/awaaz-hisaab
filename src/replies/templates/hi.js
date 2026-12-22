// Hindi (Devanagari) replies. Keys not here fall back to Roman Urdu, which Hindi readers can also read.
// Helpers `h` come from replies/format.js.
function balLine(name, balance, h) {
  const n = Number(balance);
  const rs = h.formatRs(Math.abs(n));
  if (n > 0) return `${name} से ${rs} लेने हैं।`;
  if (n < 0) return `आपको ${name} को ${rs} देने हैं।`;
  return `${name} का हिसाब बराबर है।`;
}
const balTail = (d, h) => (h.present(d.contactName) && h.present(d.contactBalance) ? ` ${balLine(d.contactName, d.contactBalance, h)}` : '');
const who = (d, h) => (h.present(d.contactName) ? ` - ${d.contactName}${d.paymentMode === 'credit' ? ' (उधार)' : ''}` : '');
const detail = (d, h) => {
  const parts = [h.present(d.quantity) ? h.qty(d.quantity, d.unit, 'hi') : '', d.item].filter(h.present);
  return parts.length ? ` - ${parts.join(' ')}` : '';
};
const stockTail = (d, h) => {
  const s = h.stockLine(d.stock, 'hi');
  return s ? ` ${s}` : '';
};
const PERIOD = { today: 'आज', yesterday: 'कल', week: 'इस हफ्ते', month: 'इस महीने' };

export default {
  welcome: (d) =>
    `नमस्ते ${d.name}! आपका हिसाब-किताब अब इसी व्हाट्सऐप नंबर पर है। वॉइस नोट या मैसेज भेजें, जैसे "आज 5000 की बिक्री हुई"। मदद के लिए "help" भेजें।`,
  sale_recorded: (d, h) =>
    `बिक्री दर्ज हो गई: ${h.formatRs(d.amount)}${detail(d, h)}${h.rateText(d, 'hi')}${who(d, h)}। एंट्री नंबर ${d.txnNo}।${balTail(d, h)}${stockTail(d, h)}`,
  purchase_recorded: (d, h) =>
    `खरीदारी दर्ज: ${h.formatRs(d.amount)}${detail(d, h)}${h.rateText(d, 'hi')}${who(d, h)}। एंट्री नंबर ${d.txnNo}।${balTail(d, h)}${stockTail(d, h)}`,
  expense_recorded: (d, h) => `खर्चा दर्ज: ${h.formatRs(d.amount)} (${d.category})। एंट्री नंबर ${d.txnNo}।`,
  payment_received_recorded: (d, h) => `${d.contactName} से ${h.formatRs(d.amount)} वसूल दर्ज। एंट्री नंबर ${d.txnNo}।${balTail(d, h)}`,
  payment_made_recorded: (d, h) => `${d.contactName} को ${h.formatRs(d.amount)} अदायगी दर्ज। एंट्री नंबर ${d.txnNo}।${balTail(d, h)}`,
  credit_given_recorded: (d, h) => `${d.contactName} को ${h.formatRs(d.amount)} उधार दिया दर्ज। एंट्री नंबर ${d.txnNo}।${balTail(d, h)}`,
  credit_taken_recorded: (d, h) => `${d.contactName} से ${h.formatRs(d.amount)} उधार लिया दर्ज। एंट्री नंबर ${d.txnNo}।${balTail(d, h)}`,
  undo_done: (d, h) =>
    `एंट्री नंबर ${d.txnNo} (${h.intentLabel(h.intentForTxnType(d.type), 'hi')}) ${h.formatRs(d.amount)} रद्द कर दी गई।`,
  daily_summary: (d, h) => {
    const to = h.present(d.to) && d.to !== d.from ? ` से ${h.formatDate(d.to)} तक` : '';
    return [
      `${PERIOD[d.period] ?? d.period} का हिसाब (${h.formatDate(d.from)}${to}):`,
      `बिक्री: ${h.formatRs(d.sales)}`,
      `खरीदारी: ${h.formatRs(d.purchases)}`,
      `खर्चा: ${h.formatRs(d.expenses)}`,
      `वसूली: ${h.formatRs(d.received)}`,
      `अदायगी: ${h.formatRs(d.paid)}`,
      `मुनाफ़ा (अंदाज़ा): ${h.formatRs(d.net)}`,
      `गल्ला (कैश): ${h.formatRs(d.cashBalance)}`,
      `कुल एंट्री: ${d.txnCount}`,
      ...(d.lowStock?.length ? [`स्टॉक कम: ${d.lowStock.map((p) => `${p.item} (${h.qty(p.stock, p.unit, 'hi')})`).join(', ')}`] : []),
    ].join('\n');
  },
  balance: (d, h) =>
    [
      `गल्ला (कैश): ${h.formatRs(d.cash)}`,
      `बैंक: ${h.formatRs(d.bank)}`,
      `लोगों से लेने हैं: ${h.formatRs(d.receivables)}`,
      `आपको देने हैं: ${h.formatRs(d.payables)}`,
    ].join('\n'),
  contact_balance: (d, h) => balLine(d.contactName, d.balance, h),
  help: () =>
    [
      'आप यह बोल या लिख सकते हैं:',
      '- "आज 5000 की बिक्री हुई"',
      '- "10 किलो चीनी 180 रुपये किलो के हिसाब से बेची"',
      '- "चीनी 50 किलो स्टॉक में डालो" / "चीनी कितनी बची है"',
      '- "अहमद को 2000 उधार दिया" / "अहमद का हिसाब बताओ"',
      '- "आज का हिसाब बताओ" / "उधार की लिस्ट बताओ"',
      '- "आखिरी एंट्री गलत है"',
    ].join('\n'),
  confirm_request: (d, h) => {
    const amount = h.present(d.amount) ? ` ${h.formatRs(d.amount)}` : '';
    const contact = h.present(d.contactName) ? ` - ${d.contactName}` : '';
    return `पक्का करें: ${h.intentLabel(d.intent, 'hi')}${amount}${contact}। सही है तो "हाँ" भेजें, वरना "नहीं"।`;
  },
  cancelled: () => 'ठीक है, रद्द कर दिया।',
  nothing_to_confirm: () => 'पक्का करने के लिए कोई एंट्री बाकी नहीं।',
  missing_info: (d, h) =>
    `${h.intentLabel(d.intent, 'hi')}${h.present(d.item) ? ` (${h.itemPhrase(d)})` : ''} के लिए बस यह बताएँ: ${h.missingFields(d).map((f) => h.missingLabel(f, 'hi')).join(', ')}। रद्द करने के लिए "नहीं" बोलें।`,
  not_found_contact: (d) => `"${d.name}" नाम का कोई खाता नहीं मिला।`,
  unknown: () => 'माफ़ कीजिए, समझ नहीं आया। दोबारा बोलें या "help" भेजें।',
  error: () => 'माफ़ कीजिए, कोई दिक्कत आ गई। थोड़ी देर बाद फिर कोशिश करें।',
  transcription_failed: () => 'माफ़ कीजिए, आवाज़ समझ नहीं आई। साफ़ आवाज़ में दोबारा बोलें या लिखकर भेजें।',
  stock_updated: (d, h) => {
    const verb = { add: 'में बढ़त', remove: 'में कमी', set: 'अपडेट' }[d.mode] ?? 'अपडेट';
    return `स्टॉक ${verb}: ${d.item}${d.mode === 'set' ? '' : ` ${h.qty(d.moved, d.unit, 'hi')}`}। ${h.stockLine(d, 'hi')}`;
  },
  price_set: (d, h) => `${d.item} का रेट दर्ज: ${h.formatRs(d.price)}${h.present(d.unit) ? ` प्रति ${h.unitLabel(d.unit, 'hi')}` : ''}।`,
  stock_item: (d, h) => {
    const price = h.present(d.salePrice) ? ` रेट: ${h.formatRs(d.salePrice)}${h.present(d.unit) ? ` प्रति ${h.unitLabel(d.unit, 'hi')}` : ''}।` : '';
    return `${h.stockLine(d, 'hi')}${price}`;
  },
  stock_list: (d, h) => {
    const items = d.items ?? [];
    if (items.length === 0) return 'अभी कोई स्टॉक दर्ज नहीं। ऐसे बोलें: "चीनी 50 किलो स्टॉक में डालो"।';
    return ['स्टॉक:', ...items.map((p) => `- ${p.item}: ${h.qty(p.stock, p.unit, 'hi')}${p.low ? ' (कम है)' : ''}`)].join('\n');
  },
  not_found_item: (d) => `"${d.item}" का कोई स्टॉक दर्ज नहीं।`,
  dues_list: (d, h) => {
    const r = d.receivable ?? [];
    const p = d.payable ?? [];
    if (!r.length && !p.length) return 'किसी का कोई उधार बाकी नहीं।';
    const lines = [];
    if (r.length) lines.push('लोगों से लेने हैं:', ...r.map((c) => `- ${c.name}: ${h.formatRs(c.balance)}`));
    if (p.length) lines.push('आपको देने हैं:', ...p.map((c) => `- ${c.name}: ${h.formatRs(c.balance)}`));
    return lines.join('\n');
  },
  language_set: (d, h) => `ठीक है, अब जवाब ${h.languageName(d.language, 'hi')} में मिलेंगे।`,
  unit_mismatch: (d, h) => `${d.item} का स्टॉक ${h.unitLabel(d.productUnit, 'hi')} में है, ${h.unitLabel(d.unit, 'hi')} में नहीं। दोबारा बताएँ।`,
};
