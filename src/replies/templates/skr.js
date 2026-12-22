// Saraiki (Shahmukhi) partial set. Missing keys fall back to Urdu, which Saraiki speakers read and understand.
// NOTE: a short set of everyday phrases; have a native speaker review the wording before production use.
import ur from './ur.js';
import { intentLabel, formatRs, present, itemPhrase, stockLine, rateText } from '../format.js';

export default {
  unknown: () => 'معافی، سمجھ کائنی آئی۔ ولدا ݙسو یا "help" لکھو۔',
  confirm_request: (d) =>
    `پکا کرو: ${intentLabel(d.intent, 'ur')}${present(d.amount) ? ` ${formatRs(d.amount)}` : ''}۔ ٹھیک ہے تاں "ہا" آکھو، نئیں تاں "کائنی"۔`,
  cancelled: () => 'ٹھیک ہے، رد کر ݙتا۔',
  sale_recorded: (d) => {
    const detail = itemPhrase(d);
    const stock = stockLine(d.stock, 'skr');
    return `وکری درج تھی ڳئی: ${formatRs(d.amount)}${detail ? ` - ${detail}` : ''}${rateText(d, 'skr')}۔ اندراج نمبر ${d.txnNo}۔${stock ? ` ${stock}` : ''}`;
  },
  purchase_recorded: (d) => {
    const detail = itemPhrase(d);
    const stock = stockLine(d.stock, 'skr');
    return `خریداری درج تھی ڳئی: ${formatRs(d.amount)}${detail ? ` - ${detail}` : ''}${rateText(d, 'skr')}۔ اندراج نمبر ${d.txnNo}۔${stock ? ` ${stock}` : ''}`;
  },
  language_set: () => 'ٹھیک ہے، ہݨ جواب سرائیکی وچ ملسن۔',
  help: ur.help,
  stt_not_configured: ur.stt_not_configured,
};
