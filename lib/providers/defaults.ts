import type { ProviderAdapter } from "@/lib/providers/provider";
import { registerProvider } from "@/lib/providers/registry";

const configurationOnlyHealth = async () => ({ available: null, lastCheckedAt: null, error: null, checked: false });

const providerDefinitions: ProviderAdapter[] = [
  {
    id: "groq",
    capabilities: () => [{ provider: "groq", capability: "llm", models: "unknown", languages: "unknown", maxDurationSec: null, maxResolution: null, estCost: null, free: true }],
    health: configurationOnlyHealth,
  },
  {
    id: "edge-tts",
    capabilities: () => [{ provider: "edge-tts", capability: "tts", models: "unknown", languages: "unknown", maxDurationSec: null, maxResolution: null, estCost: 0, free: true }],
    health: configurationOnlyHealth,
  },
  {
    id: "ffmpeg-local",
    capabilities: () => [{ provider: "ffmpeg-local", capability: "video", models: ["ffmpeg"], languages: [], maxDurationSec: null, maxResolution: null, estCost: 0, free: true }],
    health: configurationOnlyHealth,
  },
];

for (const provider of providerDefinitions) registerProvider(provider);
