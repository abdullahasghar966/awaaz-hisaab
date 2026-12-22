// Unit tests for the Assignment 3 additions: transliteration, rates, units, inventory, TTS, WhatsApp audio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transliterateDevanagari } from '../../src/lang/translit.js';
import { extractRate, extractAmount, extractQuantity } from '../../src/nlp/numbers.js';
import { canonicalItemKey } from '../../src/nlp/lexicon.js';
import { parseWithRules } from '../../src/nlp/rules.js';
import { normalizeIntentResult, validateIntent } from '../../src/nlp/schema.js';
import { convertQty, compatibleUnits } from '../../src/utils/units.js';
import { createServices } from '../../src/domain/index.js';
import { speakable } from '../../src/tts/speakable.js';
import { createTts } from '../../src/tts/index.js';
import { createWhatsAppClient } from '../../src/whatsapp/client.js';
import { loadConfig } from '../../src/config.js';
import { createTestDb } from '../helpers/db.js';
import { fixedClock } from '../helpers/clock.js';

const ctx = { today: '2026-11-24', knownContacts: ['Ahmed'], knownStaff: [], knownItems: [] };

test('Devanagari transliteration matches the Roman Urdu lexicon', () => {
  assert.equal(transliterateDevanagari('आज 10 किलो चीनी 180 रुपये किलो के हिसाब से बेची है'),
    'aj 10 kilo chini 180 rupye kilo ke hisab se bechi hai');
  assert.equal(transliterateDevanagari('कितनी'), 'kitni');
  assert.equal(transliterateDevanagari('हज़ार'), 'hazar');
  assert.equal(transliterateDevanagari('बताओ'), 'batao');
  assert.equal(transliterateDevanagari('२५०'), '250');
  assert.equal(transliterateDevanagari('no hindi here'), 'no hindi here');
});

test('extractRate: the common ways of saying a per-unit price', () => {
  assert.deepEqual(pick(extractRate('10 kilo cheeni 180 rupay kilo ke hisaab se')), { value: 180, unit: 'kg' });
  assert.deepEqual(pick(extractRate('180 rupay fi kilo')), { value: 180, unit: 'kg' });
  assert.deepEqual(pick(extractRate('3 bori 1200 ka bori')), { value: 1200, unit: 'bori' });
  assert.deepEqual(pick(extractRate('fi kilo 180 rupay')), { value: 180, unit: 'kg' });
  assert.deepEqual(pick(extractRate('10 کلو چینی 180 روپے کلو')), { value: 180, unit: 'kg' });
  assert.equal(extractRate('aaj 5000 ki sale hui'), null);
  assert.equal(extractRate('Ahmed ko 8000 ka maal udhaar'), null);
});

test('the rate is not mistaken for the total or the quantity', () => {
  const text = '10 kilo cheeni 180 rupay kilo';
  const r = extractRate(text);
  assert.equal(extractAmount(text, { skip: r }), null);
  assert.deepEqual(extractQuantity(text, { skip: r }), { quantity: 10, unit: 'kg', item: 'cheeni' });
  assert.equal(extractAmount('10 kilo cheeni 180 rupay kilo, kul 1800 rupay', { skip: extractRate('10 kilo cheeni 180 rupay kilo, kul 1800 rupay') }), 1800);
});

test('item before the quantity is found too', () => {
  assert.equal(extractQuantity('cheeni 50 kilo stock mein daalo').item, 'cheeni');
});

test('synonyms collapse to one product key', () => {
  assert.equal(canonicalItemKey('Cheeni'), canonicalItemKey('چینی'));
  assert.equal(canonicalItemKey('chini'), 'sugar');
  assert.equal(canonicalItemKey('Cement'), 'cement');
  assert.equal(canonicalItemKey('surf'), 'surf');
});

test('units convert within a group only', () => {
  assert.equal(convertQty(2, 'maund', 'kg'), 80);
  assert.equal(convertQty(500, 'gram', 'kg'), 0.5);
  assert.equal(convertQty(2, 'dozen', 'piece'), 24);
  assert.equal(convertQty(1, 'kg', 'litre'), null);
  assert.ok(compatibleUnits(null, 'kg'));
});

test('amount = quantity x unitPrice when only the rate is said (also for LLM output)', () => {
  const r = normalizeIntentResult({ intent: 'record_sale', quantity: 10, unit: 'kg', item: 'cheeni', unitPrice: 180, confidence: 0.9 }, 'llm');
  assert.equal(r.entities.amount, 1800);
  const said = normalizeIntentResult({ intent: 'record_sale', amount: 1750, quantity: 10, unitPrice: 180 }, 'llm');
  assert.equal(said.entities.amount, 1750, 'a total that was said is kept');
});

test('validateIntent asks for quantity, not amount, when a rate is known', () => {
  const r = normalizeIntentResult({ intent: 'record_sale', unit: 'kg', item: 'cheeni', unitPrice: 180 }, 'rules');
  assert.deepEqual(validateIntent(r).missing, ['quantity']);
});

test('rules: new intents', () => {
  const cases = [
    ['cheeni 50 kilo stock mein add karo', 'add_stock'],
    ['2 kilo cheeni kharab ho gayi', 'remove_stock'],
    ['cheeni ka stock 40 kilo kar do', 'set_stock'],
    ['stock batao', 'stock_query'],
    ['cheeni ka rate 180 rupay kilo hai', 'set_price'],
    ['udhaar ki list batao', 'dues_list'],
    ['meri zubaan balochi hai', 'set_language'],
    ['चीनी कितनी बची है', 'stock_query'],
    // existing intents still win where they should
    ['aaj 5000 ki sale hui', 'record_sale'],
    ['Ahmed ka hisaab batao', 'contact_balance'],
    ['aaj ki sale batao', 'daily_summary'],
    ['20 bori cement 1200 rupay bori khareeda', 'record_purchase'],
  ];
  for (const [text, intent] of cases) assert.equal(parseWithRules(text, ctx).intent, intent, text);
  assert.equal(parseWithRules('meri zubaan balochi hai', ctx).entities.replyLanguage, 'bal');
});

test('inventory: sale and purchase move stock in one transaction with the ledger', () => {
  const db = createTestDb();
  const s = createServices(db, { clock: fixedClock(), timezone: 'Asia/Karachi' });
  const owner = s.businesses.registerOwner({ phone: '923001112222', name: 'Test' });
  const c = { businessId: owner.businessId, userId: owner.id };
  s.inventory.adjustStock(c, { item: 'cheeni', quantity: 50, unit: 'kg', mode: 'add' });
  const sale = s.inventory.recordSale(c, { amount: 1800, item: 'cheeni', quantity: 10, unit: 'kg' });
  assert.equal(sale.stock.stock, 40);
  assert.equal(s.inventory.find(owner.businessId, 'chini').salePrice, 180);
  s.inventory.recordPurchase(c, { amount: 14000, item: 'cheeni', quantity: 2, unit: 'maund' });
  assert.equal(s.inventory.find(owner.businessId, 'cheeni').stock, 120);
  assert.equal(s.inventory.find(owner.businessId, 'cheeni').costPrice, 175);
  // a unit that cannot convert is refused and nothing is written
  assert.throws(() => s.inventory.recordSale(c, { amount: 100, item: 'cheeni', quantity: 1, unit: 'litre' }), /Unit does not match/);
  assert.equal(s.ledger.listTransactions(owner.businessId, {}).length, 2);
  // undo the purchase -> stock back to 40
  s.inventory.undoLast(c);
  assert.equal(s.inventory.find(owner.businessId, 'cheeni').stock, 40);
  assert.equal(s.inventory.recentMovements(owner.businessId).at(0).reason, 'void');
});

test('preferred language column is added to an existing database', () => {
  const db = createTestDb();
  const cols = db.prepare('PRAGMA table_info(users)').all().map((x) => x.name);
  assert.ok(cols.includes('preferred_language'));
});

test('speakable: rupees, numbers and lists read naturally', () => {
  assert.equal(speakable('Sale darj ho gayi: Rs 1,800. Entry #3.', 'roman-ur'), 'Sale darj ho gayi: 1800 rupay. Entry number 3.');
  assert.equal(speakable('فروخت: Rs 1,800\n- چینی', 'ur'), 'فروخت: 1800 روپے۔ چینی');
  assert.match(speakable('Rs 500', 'hi'), /500 रुपये/);
});

test('OpenAI TTS: posts to /audio/speech and returns an Ogg voice note', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return new Response(Buffer.from('OggS'), { status: 200 });
  };
  const tts = createTts({ provider: 'openai', apiKey: 'k', model: 'gpt-4o-mini-tts', voice: 'alloy', baseUrl: 'https://api.example.test/v1' }, { fetchImpl });
  const out = await tts.synthesize('1800 rupay', 'skr');
  assert.equal(calls[0].url, 'https://api.example.test/v1/audio/speech');
  assert.equal(calls[0].body.response_format, 'opus');
  assert.match(calls[0].body.instructions, /Saraiki/);
  assert.equal(out.mimeType, 'audio/ogg');
  assert.equal(out.buffer.toString(), 'OggS');
});

test('TTS config: openai only with a real OpenAI key; browser otherwise', () => {
  assert.equal(loadConfig({}).tts.provider, 'browser');
  assert.equal(loadConfig({ OPENAI_API_KEY: 'sk' }).tts.provider, 'openai');
  assert.equal(loadConfig({ OPENAI_API_KEY: 'gsk', OPENAI_BASE_URL: 'https://api.groq.com/openai/v1' }).tts.provider, 'browser');
  assert.equal(loadConfig({ VOICE_REPLIES: 'ALWAYS' }).voiceReplies, 'always');
  assert.equal(loadConfig({ VOICE_REPLIES: 'loud' }).voiceReplies, 'auto');
});

test('meta sendAudio uploads the media, then sends an audio message', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init });
    const body = String(url).endsWith('/media') ? { id: 'MEDIA1' } : { messages: [{ id: 'wamid.A' }] };
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const wa = createWhatsAppClient({ provider: 'meta', accessToken: 'T', phoneNumberId: '111', graphVersion: 'v21.0',
    graphBaseUrl: 'https://graph.example.test' }, { fetchImpl });
  const res = await wa.sendAudio('923001112222', Buffer.from('OggS'), 'audio/ogg');
  assert.deepEqual(res, { ok: true, messageId: 'wamid.A' });
  assert.equal(calls[0].url, 'https://graph.example.test/v21.0/111/media');
  assert.ok(calls[0].init.body instanceof FormData);
  assert.deepEqual(JSON.parse(calls[1].init.body).audio, { id: 'MEDIA1' });
});

function pick(r) {
  return r ? { value: r.value, unit: r.unit } : r;
}
