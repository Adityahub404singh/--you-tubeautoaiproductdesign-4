import { MsEdgeTTS } from "msedge-tts";

const CACHE_MS = 60 * 60 * 1000;
let cache = { expiresAt: 0, voices: [] };

export const VOICE_STYLE_PRESETS = Object.freeze({
  natural: { rate: "+0%", pitch: "+0Hz", approximation: false },
  conversational: { rate: "+3%", pitch: "+0Hz", approximation: true },
  cinematic: { rate: "-6%", pitch: "-2Hz", approximation: true },
  documentary: { rate: "-2%", pitch: "-1Hz", approximation: true },
  "deep-narrator": { rate: "-8%", pitch: "-4Hz", approximation: true },
  energetic: { rate: "+12%", pitch: "+2Hz", approximation: true },
  motivational: { rate: "+5%", pitch: "+1Hz", approximation: true },
  calm: { rate: "-8%", pitch: "-1Hz", approximation: true },
  suspenseful: { rate: "-10%", pitch: "-2Hz", approximation: true },
  horror: { rate: "-12%", pitch: "-4Hz", approximation: true },
  educational: { rate: "+0%", pitch: "+0Hz", approximation: false },
  professional: { rate: "-1%", pitch: "+0Hz", approximation: true },
  storytelling: { rate: "-3%", pitch: "+0Hz", approximation: true },
  warm: { rate: "+0%", pitch: "+0Hz", approximation: true },
  bright: { rate: "+12%", pitch: "+2Hz", approximation: true },
  deep: { rate: "-5%", pitch: "-4Hz", approximation: true },
  clear: { rate: "+3%", pitch: "+0Hz", approximation: true },
});

export function resetVoiceCatalogCache() {
  cache = { expiresAt: 0, voices: [] };
}

export async function getEdgeVoiceCatalog({ clientFactory = () => new MsEdgeTTS(), timeoutMs = 10000, now = Date.now } = {}) {
  if (cache.expiresAt > now() && cache.voices.length) return { available: true, cached: true, voices: cache.voices };
  try {
    const tts = clientFactory();
    const voices = await Promise.race([
      tts.getVoices(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("voice_catalog_timeout")), timeoutMs)),
    ]);
    const normalized = voices.filter((voice) => voice.ShortName && voice.Locale).map((voice) => ({
      id: voice.ShortName,
      name: voice.FriendlyName || voice.Name,
      locale: voice.Locale,
      language: voice.Locale.split("-")[0].toLowerCase(),
      gender: voice.Gender || "unknown",
      provider: "msedge-tts",
      styles: [],
      emotionSupport: false,
    }));
    if (!normalized.length) throw new Error("empty_voice_catalog");
    cache = { expiresAt: now() + CACHE_MS, voices: normalized };
    return { available: true, cached: false, voices: normalized };
  } catch {
    return { available: cache.voices.length > 0, cached: cache.voices.length > 0, voices: cache.voices, error: cache.voices.length ? undefined : "voice_catalog_unavailable" };
  }
}

export function getVoiceStylePreset(style) {
  return VOICE_STYLE_PRESETS[style] || VOICE_STYLE_PRESETS.natural;
}

export const LOCAL_VOICESTUDIO_CATALOG = [
  {
    "id": "kitten:expr-voice-2-f",
    "name": "KittenTTS Bella (Warm Expressive · Local CPU)",
    "locale": "en-US",
    "language": "en",
    "gender": "Female",
    "provider": "kittentts-local",
    "comingSoon": false
  },
  {
    "id": "kitten:expr-voice-2-m",
    "name": "KittenTTS Liam (Crisp Narrator · Local CPU)",
    "locale": "en-US",
    "language": "en",
    "gender": "Male",
    "provider": "kittentts-local",
    "comingSoon": false
  },
  {
    "id": "kitten:expr-voice-3-f",
    "name": "KittenTTS Aria (Bright Creator · Local CPU)",
    "locale": "en-US",
    "language": "en",
    "gender": "Female",
    "provider": "kittentts-local",
    "comingSoon": false
  },
  {
    "id": "kitten:expr-voice-3-m",
    "name": "KittenTTS Noah (Deep Documentary · Local CPU)",
    "locale": "en-US",
    "language": "en",
    "gender": "Male",
    "provider": "kittentts-local",
    "comingSoon": false
  },
  {
    "id": "kitten:expr-voice-4-f",
    "name": "KittenTTS Maya (Clear Explainer · Local CPU)",
    "locale": "en-US",
    "language": "en",
    "gender": "Female",
    "provider": "kittentts-local",
    "comingSoon": false
  },
  {
    "id": "kitten:expr-voice-4-m",
    "name": "KittenTTS Ethan (Dynamic Host · Local CPU)",
    "locale": "en-US",
    "language": "en",
    "gender": "Male",
    "provider": "kittentts-local",
    "comingSoon": false
  },
  {
    "id": "kitten:expr-voice-5-f",
    "name": "KittenTTS Nova (Calm Storyteller · Local CPU)",
    "locale": "en-US",
    "language": "en",
    "gender": "Female",
    "provider": "kittentts-local",
    "comingSoon": false
  },
  {
    "id": "kitten:expr-voice-5-m",
    "name": "KittenTTS Orion (Bold Trailer · Local CPU)",
    "locale": "en-US",
    "language": "en",
    "gender": "Male",
    "provider": "kittentts-local",
    "comingSoon": false
  },
  {
    "id": "coming-soon:omnivoice",
    "name": "OmniVoice 600+ Languages (Zero-Shot Clone) [Coming Soon]",
    "locale": "multi",
    "language": "en",
    "gender": "All",
    "provider": "omnivoice-pro",
    "comingSoon": true
  },
  {
    "id": "coming-soon:moss-tts-nano",
    "name": "MOSS-TTS-Nano (Hindi + English 100M) [Coming Soon]",
    "locale": "hi-IN",
    "language": "hi",
    "gender": "All",
    "provider": "moss-tts-nano",
    "comingSoon": true
  },
  {
    "id": "coming-soon:indextts2",
    "name": "IndexTTS 2.5 (Emotion Zero-Shot Pro) [Coming Soon]",
    "locale": "multi",
    "language": "en",
    "gender": "All",
    "provider": "indextts2",
    "comingSoon": true
  },
  {
    "id": "coming-soon:moss-tts-v15",
    "name": "MOSS-TTS v1.5 (8B Studio Realism) [Coming Soon]",
    "locale": "multi",
    "language": "en",
    "gender": "All",
    "provider": "moss-tts-v15",
    "comingSoon": true
  },
  {
    "id": "coming-soon:supertonic3",
    "name": "Supertonic-3 ONNX (31 Languages) [Coming Soon]",
    "locale": "multi",
    "language": "en",
    "gender": "All",
    "provider": "supertonic3",
    "comingSoon": true
  }
];
