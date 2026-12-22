// Text-to-speech for voice replies. Providers:
//  - openai:  OpenAI /audio/speech (gpt-4o-mini-tts by default), Ogg/Opus output = a real WhatsApp voice note.
//  - browser: no server audio; the simulator speaks replies with the browser's own speech synthesis.
//  - none:    voice replies off.
// Every provider exposes { name, enabled, synthesize(text, lang) -> { buffer, mimeType } | null }.

export const LANGUAGE_NAMES = {
  ur: 'Urdu', 'roman-ur': 'Urdu', pa: 'Punjabi', ps: 'Pashto', sd: 'Sindhi', skr: 'Saraiki', bal: 'Balochi',
  hi: 'Hindi', en: 'English',
};

export function createOpenAiTts({ apiKey, model = 'gpt-4o-mini-tts', voice = 'alloy', baseUrl = 'https://api.openai.com/v1',
  fetchImpl = fetch, timeoutMs = 20000 } = {}) {
  if (!apiKey) throw new Error('TTS_NO_API_KEY');
  return {
    name: 'openai',
    enabled: true,
    async synthesize(text, lang = 'ur') {
      const body = { model, voice, input: String(text).slice(0, 4000), response_format: 'opus' };
      // Only the gpt-4o TTS models take speaking instructions.
      if (model.startsWith('gpt-4o')) {
        body.instructions = `Speak in ${LANGUAGE_NAMES[lang] ?? 'Urdu'} with a natural Pakistani accent, slowly and clearly, `
          + 'like a helpful shop assistant. Read numbers as amounts of rupees where written.';
      }
      const res = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/audio/speech`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`TTS_HTTP_${res.status}`);
      return { buffer: Buffer.from(await res.arrayBuffer()), mimeType: 'audio/ogg' };
    },
  };
}

export function createTts(ttsConfig = {}, { fetchImpl = fetch } = {}) {
  switch (ttsConfig.provider) {
    case 'openai':
      return createOpenAiTts({ ...ttsConfig, fetchImpl });
    case 'browser':
      return { name: 'browser', enabled: false, synthesize: async () => null };
    case 'none':
    case undefined:
    case '':
      return { name: 'none', enabled: false, synthesize: async () => null };
    default:
      throw new Error(`Unknown TTS provider: ${ttsConfig.provider}`);
  }
}
