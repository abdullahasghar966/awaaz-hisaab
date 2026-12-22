// Assignment 3 behaviour, end to end through the pipeline (mocks, in-memory DB).
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from '../helpers/app.js';

const OWNER = '923001112222';

describe('Assignment 3: inventory, clarification, languages, voice replies', () => {
  let srv;
  let seq;
  const send = (text, extra = {}) => srv.container.pipeline.handleIncoming({
    waMessageId: `a3-${++seq}`, from: OWNER, type: 'text', text, mediaId: null, mimeType: null, profileName: null, timestamp: 1, ...extra,
  });
  const biz = () => srv.container.services.businesses.findUserByPhone(OWNER).businessId;
  const product = (name) => srv.container.services.inventory.find(biz(), name);
  const last = (r) => r.replies.at(-1);

  beforeEach(async () => {
    seq = 0;
    srv = await startTestServer();
    await send('help'); // registers the owner
  });
  afterEach(() => srv.close());

  it('the assignment scenario: records a PKR 1,800 sale and reduces sugar stock by 10 kg', async () => {
    await send('cheeni 50 kilo stock mein daalo');
    assert.equal(product('cheeni').stock, 50);

    const r = await send('Aaj 10 kilo cheeni 180 rupay kilo ke hisaab se bechi hai');
    assert.equal(r.intent, 'record_sale');
    assert.equal(last(r).key, 'sale_recorded');
    const txns = srv.container.services.ledger.listTransactions(biz(), {});
    assert.equal(txns[0].amount, 1800);
    assert.equal(txns[0].quantity, 10);
    assert.equal(product('cheeni').stock, 40);
    assert.equal(product('چینی').stock, 40, 'Urdu spelling finds the same product');
    assert.match(last(r).text, /Rs 1,800/);
    assert.match(last(r).text, /40 kilo baqi/);
    assert.equal(srv.container.services.ledger.getBalances(biz()).cash, 1800);
  });

  it('asks for the missing amount, then merges a short answer instead of guessing', async () => {
    const q = await send('5 kilo chawal bechay');
    assert.equal(last(q).key, 'missing_info');
    assert.equal(srv.container.services.ledger.listTransactions(biz(), {}).length, 0, 'nothing recorded yet');

    const a = await send('200 rupay kilo');
    assert.equal(last(a).key, 'sale_recorded');
    assert.equal(srv.container.services.ledger.listTransactions(biz(), {})[0].amount, 1000);
    assert.equal(product('chawal').salePrice, 200);
  });

  it('a bare number answers the clarifying question as the total', async () => {
    await send('5 kilo chawal bechay');
    const a = await send('1100');
    assert.equal(last(a).key, 'sale_recorded');
    assert.equal(srv.container.services.ledger.listTransactions(biz(), {})[0].amount, 1100);
  });

  it('asks for the quantity when only the rate is given', async () => {
    const q = await send('cheeni 180 rupay kilo bechi');
    assert.equal(last(q).key, 'missing_info');
    const a = await send('3 kilo');
    assert.equal(last(a).key, 'sale_recorded');
    assert.equal(srv.container.services.ledger.listTransactions(biz(), {})[0].amount, 540);
  });

  it('"nahi" cancels a pending clarifying question', async () => {
    await send('5 kilo chawal bechay');
    const r = await send('nahi');
    assert.equal(last(r).key, 'cancelled');
    const after = await send('1000');
    assert.notEqual(last(after).key, 'sale_recorded');
  });

  it('a new full instruction replaces a pending question', async () => {
    await send('5 kilo chawal bechay');
    const r = await send('bijli ka bill 3500 diya');
    assert.equal(last(r).key, 'expense_recorded');
  });

  it('prices a sale from the last known rate when no amount is said', async () => {
    await send('cheeni ka rate 180 rupay kilo hai');
    const r = await send('2 kilo cheeni bechi');
    assert.equal(last(r).key, 'sale_recorded');
    assert.equal(srv.container.services.ledger.listTransactions(biz(), {})[0].amount, 360);
    assert.match(last(r).text, /rate Rs 180 fi kilo/);
  });

  it('purchases add stock; maund converts to kg; undo puts stock back', async () => {
    await send('cheeni 10 kilo stock mein daalo');
    await send('2 man cheeni 7000 rupay man khareedi');
    assert.equal(product('cheeni').stock, 90);
    const u = await send('aakhri entry hatao');
    assert.equal(last(u).key, 'confirm_request');
    await send('haan');
    assert.equal(product('cheeni').stock, 10);
  });

  it('stock queries: one item, the whole list, and an unknown item', async () => {
    await send('cheeni 50 kilo stock mein daalo');
    await send('20 bori cement aaya');
    const one = await send('cheeni kitni bachi hai');
    assert.equal(last(one).key, 'stock_item');
    assert.match(last(one).text, /50 kilo/);
    const all = await send('stock batao');
    assert.equal(last(all).key, 'stock_list');
    assert.match(last(all).text, /Cement: 20 bori/);
    const none = await send('daal kitni bachi hai');
    assert.equal(last(none).key, 'not_found_item');
  });

  it('warns when a sale takes stock below zero (stock never recorded)', async () => {
    const r = await send('3 kilo atta 120 rupay kilo becha');
    assert.equal(last(r).key, 'sale_recorded');
    assert.match(last(r).text, /minus/);
  });

  it('spoiled goods and stock corrections', async () => {
    await send('cheeni 50 kilo stock mein daalo');
    await send('2 kilo cheeni kharab ho gayi');
    assert.equal(product('cheeni').stock, 48);
    await send('cheeni ka stock 30 kilo kar do');
    assert.equal(product('cheeni').stock, 30);
  });

  it('dues list shows customers who owe and suppliers we owe', async () => {
    await send('Ahmed ko 8000 ka maal udhaar par becha');
    await send('Bilal se 3000 udhaar liya');
    const r = await send('udhaar ki list batao');
    assert.equal(last(r).key, 'dues_list');
    assert.match(last(r).text, /Ahmed: Rs 8,000/);
    assert.match(last(r).text, /Bilal: Rs 3,000/);
  });

  it('Hindi (Devanagari) is understood and answered in Hindi', async () => {
    await send('चीनी 50 किलो स्टॉक में डालो');
    const r = await send('आज 10 किलो चीनी 180 रुपये किलो के हिसाब से बेची है');
    assert.equal(r.language, 'hi');
    assert.equal(last(r).key, 'sale_recorded');
    assert.match(last(r).text, /बिक्री दर्ज हो गई: Rs 1,800/);
    assert.equal(product('cheeni').stock, 40);
  });

  it('the user can choose the reply language by voice; it wins over detection', async () => {
    const r = await send('meri zubaan saraiki hai');
    assert.equal(last(r).key, 'language_set');
    assert.match(last(r).text, /سرائیکی/);
    const s = await send('aaj 500 ki sale hui');
    assert.equal(s.language, 'skr');
    assert.match(last(s).text, /وکری درج تھی ڳئی/);
  });

  it('every reply carries speakable text for the simulator', async () => {
    const r = await send('aaj 1800 ki sale hui');
    assert.match(last(r).speak, /1800 rupay/);
    assert.ok(!last(r).speak.includes('Rs'));
  });
});

describe('voice replies with a TTS provider', () => {
  let srv;
  const calls = [];
  const tts = {
    name: 'fake', enabled: true,
    synthesize: async (text, lang) => { calls.push({ text, lang }); return { buffer: Buffer.from('OggS-fake'), mimeType: 'audio/ogg' }; },
  };

  beforeEach(async () => {
    calls.length = 0;
    srv = await startTestServer({}, { tts });
  });
  afterEach(() => srv.close());

  it('answers a voice note with text plus a WhatsApp voice note (auto mode)', async () => {
    const wa = srv.container.whatsapp;
    wa.registerMedia('v1', { buffer: Buffer.from('x'), mimeType: 'audio/ogg', mockTranscript: 'aaj 700 ki sale hui' });
    const r = await srv.container.pipeline.handleIncoming({ waMessageId: 'v-1', from: OWNER, type: 'audio', mediaId: 'v1' });
    assert.ok(r.replies.every((x) => x.voice));
    const audio = wa.outbox.filter((m) => m.audio);
    assert.equal(audio.length, r.replies.length);
    assert.equal(audio[0].audio.mimeType, 'audio/ogg');
    assert.match(calls.at(-1).text, /700 rupay/);
  });

  it('a typed message gets text only in auto mode', async () => {
    const r = await srv.container.pipeline.handleIncoming({ waMessageId: 't-1', from: OWNER, type: 'text', text: 'aaj 700 ki sale hui' });
    assert.ok(r.replies.every((x) => !x.voice));
    assert.equal(srv.container.whatsapp.outbox.filter((m) => m.audio).length, 0);
  });

  it('the simulator (dry run) gets the audio inline as base64', async () => {
    const r = await srv.container.pipeline.handleIncoming(
      { waMessageId: 'd-1', from: OWNER, type: 'audio', audioBuffer: Buffer.from('x'), mockTranscript: 'aaj 700 ki sale hui' },
      { dryRun: true },
    );
    assert.equal(Buffer.from(r.replies.at(-1).audioBase64, 'base64').toString(), 'OggS-fake');
  });

  it('a failing TTS never blocks the text reply', async () => {
    tts.synthesize = async () => { throw new Error('TTS_HTTP_500'); };
    srv.container.whatsapp.registerMedia('v2', { buffer: Buffer.from('x'), mimeType: 'audio/ogg', mockTranscript: 'aaj 700 ki sale hui' });
    const r = await srv.container.pipeline.handleIncoming({ waMessageId: 'v-2', from: OWNER, type: 'audio', mediaId: 'v2' });
    assert.equal(r.status, 'processed');
    assert.equal(r.replies.at(-1).key, 'sale_recorded');
  });
});
