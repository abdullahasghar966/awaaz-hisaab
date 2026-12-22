// Balochi partial set. Missing keys fall back to Urdu, which most Balochi speakers in Pakistan read.
// NOTE: a very small set; have a native speaker review the wording before production use.
import ur from './ur.js';
import { intentLabel, formatRs, present } from '../format.js';

export default {
  unknown: () => 'پہ منّت، سرپد نہ بوتاں۔ دوبر بگوش یا "help" بنویس۔',
  confirm_request: (d) =>
    `${intentLabel(d.intent, 'ur')}${present(d.amount) ? ` ${formatRs(d.amount)}` : ''}۔ اگاں راست اِنت "ہو" بگوش، اگاں نہ "نہ"۔`,
  help: ur.help,
  cancelled: ur.cancelled,
  stt_not_configured: ur.stt_not_configured,
};
