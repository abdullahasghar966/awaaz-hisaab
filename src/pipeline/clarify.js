// Follow-up answers to a clarifying question. "5 kilo chawal bechay" -> "Kitne ki? ..." -> "1000" (or "200 rupay kilo").
// The short answer is merged into the half-understood instruction instead of making the user repeat everything.
import { extractPhone } from '../utils/phone.js';
import { DEVANAGARI_RE, transliterateDevanagari } from '../lang/translit.js';
import { STOPWORD_SET } from '../nlp/lexicon.js';
import { extractAmount, extractQuantity, extractRate } from '../nlp/numbers.js';
import { ENTITY_FIELDS, normalizeIntentResult, priceInUnit } from '../nlp/schema.js';
import { itemOf } from '../nlp/rules.js';
import { titleCase, tokenize } from '../utils/text.js';

// Returns the merged IntentResult, or null when the answer is a new instruction of its own.
export function mergeClarification(pending, answer, text, ctx = {}) {
  const base = pending.intentResult;
  if (answer.intent !== 'unknown' && answer.intent !== base.intent) return null;

  const raw = DEVANAGARI_RE.test(String(text ?? '')) ? transliterateDevanagari(text) : String(text ?? '');
  const e = { ...base.entities };
  const a = answer.entities ?? {};
  const missing = new Set(pending.missing ?? []);
  for (const f of ENTITY_FIELDS) if ((e[f] === null || e[f] === undefined) && a[f] !== null && a[f] !== undefined) e[f] = a[f];

  // The rules parser returns no entities for a fragment ("1800", "10 kilo", "Ahmed"), so read them directly.
  const rate = extractRate(raw);
  const skip = rate ? { from: rate.from, to: rate.to } : null;
  const q = extractQuantity(raw, { skip });
  if (q && e.quantity === null) {
    e.quantity = q.quantity;
    if (e.unitPrice !== null && e.unit && q.unit && q.unit !== e.unit) e.unitPrice = priceInUnit(e.unitPrice, e.unit, q.unit);
    e.unit = q.unit;
    if (!e.item && q.item) e.item = q.item;
  }
  if (rate && e.unitPrice === null) {
    e.unitPrice = e.unit && e.unit !== rate.unit ? priceInUnit(rate.value, rate.unit, e.unit) : rate.value;
    if (!e.unit) e.unit = rate.unit;
  }
  if (e.amount === null && !rate) {
    const amount = extractAmount(raw, { skip });
    // A bare number answers whichever number was asked for.
    if (amount !== null) {
      if (missing.has('quantity') && e.quantity === null) e.quantity = amount;
      else if (missing.has('unitPrice') && e.unitPrice === null) e.unitPrice = amount;
      else e.amount = amount;
    }
  }
  if (missing.has('staffPhone') && !e.staffPhone) e.staffPhone = extractPhone(raw);
  const tokens = tokenize(raw);
  if (missing.has('item') && !e.item) e.item = itemOf(tokens, ctx.knownItems);
  const nameTokens = tokens.filter((t) => !STOPWORD_SET.has(t) && !/^\d/.test(t)).slice(0, 2);
  if (nameTokens.length && tokens.length <= 4) {
    const name = titleCase(nameTokens.join(' '));
    if (missing.has('contactName') && !e.contactName) e.contactName = name;
    else if (missing.has('staffName') && !e.staffName) e.staffName = name;
  }
  if (missing.has('taskDescription') && !e.taskDescription && raw.trim()) e.taskDescription = raw.trim();

  // amount is recomputed from quantity x unitPrice inside normalizeIntentResult when still missing.
  return normalizeIntentResult(
    { ...base, entities: e, confidence: Math.max(base.confidence ?? 0, 0.8) },
    base.provider ?? 'rules',
  );
}

// Fills in the amount of a sale or purchase from the product's last known rate ("5 kilo cheeni bechi").
export function priceFromCatalog(result, inventory, businessId) {
  const e = result.entities;
  if (!['record_sale', 'record_purchase'].includes(result.intent) || e.amount !== null || !e.item || e.quantity === null) {
    return result;
  }
  const known = inventory.priceFor(businessId, e.item, result.intent === 'record_sale' ? 'sale' : 'cost');
  if (!known) return result;
  const price = e.unit && known.unit ? priceInUnit(known.price, known.unit, e.unit) : known.price;
  if (price === null) return result;
  const entities = { ...e, unitPrice: price, unit: e.unit ?? known.unit, amount: Math.round(e.quantity * price * 100) / 100 };
  return { ...result, entities, pricedFromCatalog: true };
}
