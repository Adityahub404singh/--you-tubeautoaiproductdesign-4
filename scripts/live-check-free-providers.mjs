import { MsEdgeTTS } from "msedge-tts";

const requested = process.argv[2];
if (requested !== "--edge-voices") {
  console.log("Manual live check only. Run with --edge-voices to query the free Microsoft Edge voice catalog.");
  process.exit(0);
}

try {
  const voices = await Promise.race([
    new MsEdgeTTS().getVoices(),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 10000)),
  ]);
  console.log(`Edge TTS live catalog available: ${voices.length} voices; languages: ${[...new Set(voices.map((voice) => voice.Locale))].slice(0, 30).join(", ")}`);
} catch {
  console.error("Edge TTS live catalog unavailable; no credentials or provider response details were printed.");
  process.exitCode = 1;
}
