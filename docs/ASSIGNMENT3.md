# Assignment 03: AI-Powered WhatsApp Business Assistant

This document maps the Assignment 03 problem statement to the Awaaz Hisaab implementation. The base system (WhatsApp webhook, speech-to-text, intent extraction, double-entry ledger, staff tasks, admin dashboard) is described in `ARCHITECTURE.md`. This file covers what Assignment 03 added and how each requirement is met.

## 1. Requirements and how they are met

| Requirement (problem statement) | Implementation |
|---|---|
| WhatsApp is the only user-facing interface | Meta WhatsApp Cloud API webhook (`src/routes/webhook.js`). Every function, including inventory, works through voice notes or text. The admin dashboard is optional and read-only. |
| Voice messages in, no reading or writing needed | Voice notes are transcribed (OpenAI Whisper, Groq, or self-hosted whisper.cpp). Replies come back as a WhatsApp voice note as well as text (section 4). |
| Urdu, Pashto, Punjabi, Sindhi, Saraiki, Balochi, Hindi | Language detection for all seven plus Roman Urdu and English (`src/lang/detect.js`). Hindi (Devanagari) is transliterated to Roman so the same rules apply (`src/lang/translit.js`). Replies are available in each language (section 3). |
| Conversational, no fixed commands | Claude or a local Ollama model extracts the intent from free speech. A rules parser with a multilingual lexicon is the offline fallback. |
| Ask for clarification instead of recording a wrong transaction | Missing details are asked for one at a time, and the short answer is merged into the pending instruction (section 2.3). Large amounts and low-confidence parses need a "haan" first. |
| Inventory: add products, check stock, update quantities | `products` and `stock_movements` tables, `src/domain/inventory.js`; intents `add_stock`, `remove_stock`, `set_stock`, `stock_query`, `set_price`. |
| Sales and purchases adjust inventory | A sale or purchase that names an item writes the ledger entry and the stock change in one database transaction. Undo reverses both. |
| Accounts: income, expenses, credit sales, customer dues, supplier payments | Double-entry ledger (cash, bank, receivables, payables, sales, purchases, expenses), plus the new `dues_list` intent ("udhaar ki list batao"). |
| Reports and spoken questions | Daily, weekly and monthly summaries (with low-stock items), balances, per-person balances, stock of one item or the full list, dues list. |

## 2. The illustrative scenario, step by step

> Shopkeeper: "Aaj 10 kilo cheeni 180 rupay kilo ke hisaab se bechi hai."

1. **Speech to text.** The voice note becomes the text above, or the Urdu-script equivalent.
2. **Intent and entities.** `record_sale`, quantity 10, unit kg, item "cheeni", unitPrice 180. The total was not said, so amount = 10 x 180 = **1,800** (`computeAmount` in `src/nlp/schema.js`). The rate parser (`extractRate` in `src/nlp/numbers.js`) recognises "180 rupay kilo", "180 rupay fi kilo", "180 ka kilo", "fi kilo 180" and "180 per kg", and keeps the rate from being read as the total.
3. **Ledger.** Debit Cash 1,800 / Credit Sales 1,800.
4. **Inventory.** Sugar stock goes down by 10 kg. "cheeni", "chini", "sugar" and "چینی" are the same product (`ITEM_SYNONYMS` in `src/nlp/lexicon.js`). The sale price of Rs 180/kg is saved for next time.
5. **Reply** (text and voice): *"Sale darj ho gayi: Rs 1,800 - 10 kg cheeni (rate Rs 180 fi kilo). Entry #1. Cheeni ka stock: 40 kilo baqi."*

The same sentence in Urdu script or in Hindi (Devanagari) produces the same entry, with the reply in that script. This is tested in `test/e2e/assignment3.test.js`.

### 2.1 Units

Quantities convert within a group: kg, gram, maund (40 kg) and ton; piece and dozen; litre and ml (`src/utils/units.js`). Stock is kept in the product's own unit, so "2 man cheeni khareedi" adds 80 kg. A unit that cannot convert ("1 litre cheeni") is refused with a question; nothing is written.

### 2.2 Prices from the catalogue

After "cheeni ka rate 180 rupay kilo hai" (or any earlier sale of sugar), "2 kilo cheeni bechi" is priced at Rs 360. The reply states the rate it used, so the owner can say "galat" if it is wrong.

### 2.3 Clarifying questions

| Message | Reply |
|---|---|
| "5 kilo chawal bechay" | "Sale (5 kg chawal) ke liye bas yeh batayein: kul raqam (jaise "1800") ya rate (jaise "180 rupay kilo")." |
| "200 rupay kilo" | Sale recorded: Rs 1,000. |

The half-understood instruction is kept in `pending_clarifications` for 10 minutes. The next message is merged into it if it is a fragment (a number, a rate, a quantity, a name). A complete new instruction replaces it, and "nahi" cancels it. After three unanswered attempts it is dropped.

### 2.4 Stock warnings

When a sale takes stock to zero or below, the reply says so and suggests recording the stock. The daily summary lists items that are running low.

## 3. Languages

| Code | Language | Detection | Replies |
|---|---|---|---|
| `ur` | Urdu (script) | Arabic script, Urdu words | full |
| `roman-ur` | Urdu/Punjabi in Latin letters | Roman markers | full |
| `en` | English | Latin, no Roman markers | full |
| `hi` | Hindi (Devanagari) | Devanagari script; transliterated for parsing | full for common replies, Roman Urdu fallback |
| `pa` | Punjabi (Shahmukhi) | Punjabi word score, or STT hint | partial, Urdu fallback |
| `ps` | Pashto | Pashto letters (ټ ډ ړ ښ ...) | partial, Urdu fallback |
| `sd` | Sindhi | Sindhi letters (ڪ ٽ ڏ ...) | partial, Urdu fallback |
| `skr` | Saraiki | ݙ, or ٻ/ڄ/ڳ without Sindhi-only letters; common words; STT hint | partial, Urdu fallback |
| `bal` | Balochi | ۏ, common words; STT hint | minimal, Urdu fallback |

Speech-to-text engines do not reliably tell Saraiki or Balochi from Urdu or Punjabi. The user can therefore choose the reply language once by voice: **"meri zubaan Saraiki hai"** (or Balochi, Hindi, Pashto, and so on). The choice is stored in `users.preferred_language` and wins over automatic detection.

Honest limits:
- The rules parser has only a small Saraiki and Balochi vocabulary. With Claude (or a larger Ollama model) as the NLP provider, these languages are understood much better.
- The Saraiki and Balochi reply texts are short sets of everyday phrases. A native speaker should review them before real use.
- Hindi speech can be transcribed into Urdu script by Whisper's automatic detection. Set `STT_LANGUAGE=hi`, or say "meri zubaan Hindi hai", for Devanagari replies.

## 4. Voice replies

| Setting | Behaviour |
|---|---|
| `TTS_PROVIDER=openai` (default when `OPENAI_API_KEY` is a real OpenAI key) | Each reply is spoken by OpenAI `gpt-4o-mini-tts` in the reply language, as Ogg/Opus, and sent as a WhatsApp voice note (upload via `/media`, then an `audio` message) after the text. |
| `TTS_PROVIDER=browser` (default otherwise) | No server audio. The simulator speaks replies with the browser's own voices (Urdu, Hindi or Indian English, whichever is available). |
| `TTS_PROVIDER=none` | Text only. |
| `VOICE_REPLIES=auto` (default) | A voice note gets a voice reply; a typed message gets text. |
| `VOICE_REPLIES=always` / `never` | Every reply is spoken / no reply is spoken. |

Before synthesis, reply text is made speakable: "Rs 1,800" becomes "1800 rupay" (or روپے / रुपये), "#3" becomes "number 3", and list lines become sentences (`src/tts/speakable.js`). A TTS failure never blocks the text reply.

## 5. Data model additions

```sql
products (id, business_id, name, item_key UNIQUE per business, unit, stock_qty,
          sale_price_paisa, cost_price_paisa, low_stock_qty, created_at, updated_at)
stock_movements (id, business_id, product_id, transaction_id, delta,
                 reason IN ('sale','purchase','add','set','remove','void'), balance_after, created_by, source_message_id, created_at)
pending_clarifications (user_id UNIQUE, intent_json, missing_json, attempts, expires_at, ...)
users.preferred_language   -- added by a migration in src/db/index.js for existing databases
```

Every stock change is a movement row, so stock can be audited. Undoing a sale or purchase writes a reversing `void` movement.

## 6. New intents

| Intent | Example | Required | Who |
|---|---|---|---|
| `add_stock` | "cheeni 50 kilo stock mein daalo", "50 bori cement aaya" | item, quantity | owner |
| `remove_stock` | "2 kilo cheeni kharab ho gayi" | item, quantity | owner |
| `set_stock` | "cheeni ka stock 40 kilo kar do" | item, quantity | owner |
| `stock_query` | "cheeni kitni bachi hai", "stock batao", "चीनी कितनी बची है" | none | owner, staff |
| `set_price` | "cheeni ka rate 180 rupay kilo hai" | item, unitPrice | owner |
| `dues_list` | "udhaar ki list batao" | none | owner |
| `set_language` | "meri zubaan Saraiki hai" | replyLanguage | owner, staff |

New entity fields: `unitPrice` (price per one `unit`) and `replyLanguage`. The Claude and Ollama prompts and the JSON schema include them.

## 7. Testing

`npm test` runs 370+ tests with no keys and no network. The Assignment 03 tests are:

- `test/e2e/assignment3.test.js`: the exact scenario, clarification (amount, rate, quantity, cancel, replace), catalogue pricing, maund to kg, undo restoring stock, stock queries, negative-stock warning, spoiled goods, dues list, Hindi end to end, chosen reply language, and voice replies (WhatsApp voice note, text-only for typed messages, inline audio in the simulator, TTS failure).
- `test/unit/assignment3.test.js`: transliteration, rate parsing, units, synonyms, amount computation, new rules intents, the inventory service, the migration, speakable text, the OpenAI TTS request, TTS config, and the WhatsApp media upload.

## 8. Demo (simulator, no keys needed)

```
cheeni 50 kilo stock mein daalo
Aaj 10 kilo cheeni 180 rupay kilo ke hisaab se bechi hai
cheeni kitni bachi hai
5 kilo chawal bechay          -> asks for the amount
200 rupay kilo                -> records Rs 1,000
Ahmed ko 3 bori cement 1200 ka bori udhaar par becha
udhaar ki list batao
चीनी कितनी बची है
meri zubaan Saraiki hai
aaj ki sale batao
aakhri entry hatao  ->  haan
```

Open the admin dashboard's **Inventory** tab to see stock levels, rates and every stock movement.
