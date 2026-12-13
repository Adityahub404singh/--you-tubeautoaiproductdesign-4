import { pickGuaranteedUniqueAngle } from "@/lib/autopilot/unique-angle-bank";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import Groq from "groq-sdk";
import { prisma } from "@/lib/prisma";

export type AIProviderChoice = "gemini" | "openai" | "groq" | "auto";

export interface AIRouterRequest {
  userId: string;
  projectId?: string;
  renderJobId?: string;
  operation: "script" | "scene_plan" | "metadata" | "analysis" | "safety_check";
  prompt: string;
  systemInstruction?: string;
  jsonMode?: boolean;
  preferredProvider?: AIProviderChoice;
}

export interface AIRouterResponse {
  text: string;
  provider: "gemini" | "openai" | "groq" | "local_fallback";
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  costInr: number;
}

const USD_TO_INR = 86;

const PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  "gemini-2.5-flash": { input: 0.15, output: 0.60 },
  "gpt-4o-mini": { input: 0.15, output: 0.60 },
  "llama-3.3-70b-versatile": { input: 0.0, output: 0.0 },
  "local-template": { input: 0.0, output: 0.0 },
};

function cleanJsonText(raw: string, jsonMode?: boolean): string {
  const trimmed = raw.trim();
  if (!jsonMode) return trimmed;
  return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
}

function calculateCost(model: string, inputTokens: number, outputTokens: number) {
  const rate = PRICING_PER_1M[model] ?? { input: 0.15, output: 0.60 };
  const costUsd =
    (inputTokens / 1_000_000) * rate.input +
    (outputTokens / 1_000_000) * rate.output;
  return {
    costUsd: Number(costUsd.toFixed(6)),
    costInr: Number((costUsd * USD_TO_INR).toFixed(4)),
  };
}

async function runGemini(req: AIRouterRequest): Promise<AIRouterResponse> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const ai = new GoogleGenAI({ apiKey });
  const model = "gemini-2.5-flash";

  const response = await ai.models.generateContent({
    model,
    contents: req.prompt,
    config: {
      systemInstruction: req.systemInstruction,
      responseMimeType: req.jsonMode ? "application/json" : "text/plain",
    },
  });

  const text = cleanJsonText(response.text ?? "", req.jsonMode);
  const inputTokens = response.usageMetadata?.promptTokenCount ?? Math.ceil(req.prompt.length / 4);
  const outputTokens = response.usageMetadata?.candidatesTokenCount ?? Math.ceil(text.length / 4);
  const { costUsd, costInr } = calculateCost(model, inputTokens, outputTokens);

  return { text, provider: "gemini", model, inputTokens, outputTokens, costUsd, costInr };
}

async function runOpenAI(req: AIRouterRequest): Promise<AIRouterResponse> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY not configured");

  const openai = new OpenAI({ apiKey });
  const model = "gpt-4o-mini";

  const completion = await openai.chat.completions.create({
    model,
    messages: [
      ...(req.systemInstruction ? [{ role: "system" as const, content: req.systemInstruction }] : []),
      { role: "user" as const, content: req.prompt },
    ],
    response_format: req.jsonMode ? { type: "json_object" } : undefined,
  });

  const text = cleanJsonText(completion.choices[0]?.message?.content ?? "", req.jsonMode);
  const inputTokens = completion.usage?.prompt_tokens ?? Math.ceil(req.prompt.length / 4);
  const outputTokens = completion.usage?.completion_tokens ?? Math.ceil(text.length / 4);
  const { costUsd, costInr } = calculateCost(model, inputTokens, outputTokens);

  return { text, provider: "openai", model, inputTokens, outputTokens, costUsd, costInr };
}

async function runGroq(req: AIRouterRequest): Promise<AIRouterResponse> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY not configured");

  const groq = new Groq({ apiKey });
  const model = "llama-3.3-70b-versatile";

  const completion = await groq.chat.completions.create({
    model,
    messages: [
      ...(req.systemInstruction ? [{ role: "system" as const, content: req.systemInstruction }] : []),
      { role: "user" as const, content: req.prompt },
    ],
    response_format: req.jsonMode ? { type: "json_object" } : undefined,
  });

  const text = cleanJsonText(completion.choices[0]?.message?.content ?? "", req.jsonMode);
  const inputTokens = completion.usage?.prompt_tokens ?? Math.ceil(req.prompt.length / 4);
  const outputTokens = completion.usage?.completion_tokens ?? Math.ceil(text.length / 4);
  return { text, provider: "groq", model, inputTokens, outputTokens, costUsd: 0, costInr: 0 };
}

function runLocalFallback(req: AIRouterRequest): AIRouterResponse {
  let parsedPrompt: Record<string, unknown> = {};
  try { parsedPrompt = JSON.parse(req.prompt); } catch { /* plain prompt */ }
  const category = String(parsedPrompt.category || "psychology");
  const subCategory = String(parsedPrompt.subCategory || "mindset");
  const avoidList = Array.isArray(parsedPrompt.avoidPastTopics)
    ? parsedPrompt.avoidPastTopics.map((x: unknown) => String(x))
    : Array.isArray(parsedPrompt.avoidTopics)
    ? parsedPrompt.avoidTopics.map((x: unknown) => String(x))
    : [];

  const seed1 = pickGuaranteedUniqueAngle(category, avoidList);
  const seed2 = pickGuaranteedUniqueAngle(category, [...avoidList, seed1.topic, seed1.hook]);
  const seed3 = pickGuaranteedUniqueAngle(category, [...avoidList, seed1.topic, seed2.topic]);

  const toCandidate = (seed: ReturnType<typeof pickGuaranteedUniqueAngle>, score: number) => {
    const fullNarrationScript = seed.beats.map((b) => b.narration).join(" ");
    return {
      topic: seed.topic,
      hook: seed.hook,
      title: seed.topic,
      angle: seed.angleTag,
      retentionScore: score,
      hashtags: [`#${category}`, "#shorts", "#viral", "#mindset", "#facts", "#growth"],
      scriptBeats: seed.beats,
      fullNarrationScript,
      thumbnailPrompt: `Cinematic vertical 9:16 dramatic visual representing ${seed.topic}`,
    };
  };

  const cand1 = toCandidate(seed1, 94);
  const cand2 = toCandidate(seed2, 90);
  const cand3 = toCandidate(seed3, 87);

  const text = req.jsonMode
    ? JSON.stringify({
        ...cand1,
        candidates: [cand1, cand2, cand3],
        detectedNiche: category,
        audienceLanguage: String(parsedPrompt.language || "hi"),
        contentStyle: "Short-form high-retention explainer",
        bestTopics: [cand1.topic, cand2.topic, subCategory],
        underperformingTopics: [],
        contentGaps: ["Actionable real-world psychological experiments"],
        calendarPlan: [],
      })
    : `${cand1.hook} ${cand1.fullNarrationScript}`;

  return {
    text,
    provider: "local_fallback",
    model: "unique-angle-engine-v2",
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    costInr: 0,
  };
}

export async function routeAIRequest(req: AIRouterRequest): Promise<AIRouterResponse> {
  const preference = req.preferredProvider ?? "auto";
  const runners: Array<() => Promise<AIRouterResponse>> =
    preference === "openai"
      ? [() => runOpenAI(req), () => runGemini(req), () => runGroq(req)]
      : preference === "groq"
      ? [() => runGroq(req), () => runGemini(req), () => runOpenAI(req)]
      : [() => runGemini(req), () => runOpenAI(req), () => runGroq(req)];

  let result: AIRouterResponse | null = null;
  for (const runner of runners) {
    try {
      result = await runner();
      if (result.text) break;
    } catch {
      // Try next provider in fallback chain
    }
  }

  if (!result || !result.text) {
    result = runLocalFallback(req);
  }

  await prisma.usageLedger.create({
    data: {
      userId: req.userId,
      projectId: req.projectId,
      renderJobId: req.renderJobId,
      provider: result.provider,
      model: result.model,
      operation: req.operation,
      inputUnits: result.inputTokens,
      outputUnits: result.outputTokens,
      costUsd: result.costUsd,
      costInr: result.costInr,
      status: "success",
    },
  });

  return result;
}