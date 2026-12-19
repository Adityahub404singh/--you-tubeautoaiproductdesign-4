import { NextRequest, NextResponse } from "next/server"
import Groq from "groq-sdk"
import { randomUUID } from "node:crypto"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { resolveStudioSelection, SUBCATEGORIES } from "@/lib/category-registry.mjs"
import { getStudioCatalogForClient, getStudioSubcategory } from "@/lib/studio-catalog"
import { validateScriptDoc, repairScriptDoc, validateSceneCoverage } from "@/lib/script-validator.mjs"
import { splitIntoChapters } from "@/lib/duration-estimator.mjs"
import { makeLocalScriptData as makeLocalScriptTemplate } from "@/lib/local-script-template.mjs"

export async function GET() {
  return NextResponse.json({
    categories: Object.fromEntries(Object.entries(SUBCATEGORIES).map(([key, value]) => [key, value.sub || []])),
    studioCatalog: getStudioCatalogForClient(),
  })
}

type SubcategoryTemplate = { hooks: string[]; title: string; music: string }
type ScriptFields = Record<string, unknown>
type CategoryConfig = { voiceStyle: string; visualStyle: string; musicCategory: string }

function getCategoryConfig(categoryId: string): CategoryConfig {
  const profile = getStudioSubcategory(categoryId)
  return { voiceStyle: profile?.defaultVoiceStyle || "unknown", visualStyle: profile?.visualStyleGuide || "topic-relevant visuals", musicCategory: profile?.musicCategory || "ambient" }
}

// Prefer the smaller model first: it has a lower token-per-minute footprint
// and is less likely to exhaust the free on-demand organization budget.
const GROQ_MODELS = [...new Set([
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
].filter((model): model is string => Boolean(model)))]

type GroqMessages = Parameters<Groq["chat"]["completions"]["create"]>[0]["messages"]

function isRetryableModelError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false
  const err = error as { status?: number; code?: string; message?: string }
  const status = err.status
  const code = err.code?.toLowerCase() || ""
  const message = err.message?.toLowerCase() || ""
  if (status === 404 || (status && status >= 500 && status <= 504)) return true
  if (status === 400 && (
    code === "json_validate_failed" ||
    message.includes("json_validate_failed") ||
    message.includes("failed to generate json") ||
    code === "model_not_found" ||
    code === "model_decommissioned" ||
    message.includes("model does not exist") ||
    message.includes("model not found") ||
    message.includes("model is decommissioned")
  )) return true
  return false
}

function sanitizeDiagnostics(error: unknown, model: string) {
  const err = error as { status?: unknown; code?: unknown; type?: unknown; message?: string }
  return {
    model,
    status: typeof err.status === "number" ? err.status : undefined,
    code: typeof err.code === "string" ? err.code : undefined,
    type: typeof err.type === "string" ? err.type : undefined,
    message: typeof err.message === "string" ? err.message.slice(0, 240) : undefined,
  }
}

function getRetryAfterSeconds(error: unknown): number {
  const err = error as { headers?: { get?: (name: string) => string | null }; message?: string }
  const header = Number(err.headers?.get?.("retry-after") || 0)
  if (Number.isFinite(header) && header > 0) return header
  const message = err.message || ""
  const seconds = message.match(/try again in\s+([\d.]+)\s*s/i)
  if (seconds) return Number(seconds[1])
  const minutes = message.match(/try again in\s+([\d.]+)\s*m/i)
  if (minutes) return Number(minutes[1]) * 60
  return 0
}

async function groqCompletion(groq: Groq | null, messages: GroqMessages, max_tokens: number, temperature: number, jsonMode = false): Promise<string> {
  if (!groq) throw new Error("GROQ_API_KEY is not configured.")
  let lastError: unknown
  // Keep output budgets proportional to the deliverable. A 40s Short does not
  // need 4k-8k completion tokens; large requests worsen organization TPM limits.
  const baseBudget = Math.max(900, Math.min(max_tokens, 2400))
  for (const model of GROQ_MODELS) {
    const isReasoningModel = /gpt-oss|qwen3|deepseek-r1/i.test(model)
    const tokenBudget = isReasoningModel ? Math.max(4096, baseBudget * 2) : baseBudget
    const attempts = jsonMode
      ? [{ useJsonMode: true }, { useJsonMode: false }]
      : [{ useJsonMode: false }]

    for (let attemptIndex = 0; attemptIndex < attempts.length; attemptIndex += 1) {
      const attempt = attempts[attemptIndex]
      try {
        const params: Record<string, unknown> = {
          model,
          messages,
          temperature,
          max_completion_tokens: tokenBudget,
          ...(/gpt-oss/i.test(model) ? { reasoning_effort: "low" } : {}),
          ...(attempt.useJsonMode ? { response_format: { type: "json_object" } } : {}),
        }
        const res = (await groq.chat.completions.create(params as never)) as {
          choices: Array<{ message?: { content?: string | null }; finish_reason?: string | null }>
        }
        const content = res.choices[0]?.message?.content
        if (typeof content !== "string" || !content.trim()) {
          throw new Error(`Groq returned an empty completion (${model}, attempt ${attemptIndex + 1}, finish=${res.choices[0]?.finish_reason ?? "unknown"}).`)
        }
        return content
      } catch (error: unknown) {
        lastError = error
        const status = (error as { status?: number }).status
        console.warn("[GROQ PROVIDER WARNING]", {
          ...sanitizeDiagnostics(error, model),
          attempt: attemptIndex + 1,
          jsonMode: attempt.useJsonMode,
          maxTokens: tokenBudget,
        })

        // 429 is an organization-level capacity signal in many Groq tiers.
        // Repeating the same prompt or switching models immediately burns more TPM.
        if (status === 429) {
          const retryAfter = getRetryAfterSeconds(error)
          console.warn("[GROQ RATE LIMIT]", {
            retryAfterSeconds: retryAfter || undefined,
            action: "stop provider retries; use validated local script fallback",
          })
          throw error
        }

        const jsonValidationFailure =
          status === 400 &&
          (String((error as { code?: string }).code || "").toLowerCase() === "json_validate_failed" ||
            String((error as { message?: string }).message || "").toLowerCase().includes("json_validate_failed") ||
            String((error as { message?: string }).message || "").toLowerCase().includes("failed to generate json"))

        if (jsonMode && attemptIndex === 0 && jsonValidationFailure) {
          console.warn(`[GROQ JSON RETRY] Retrying ${model} without constrained JSON mode at ${tokenBudget} tokens.`)
          continue
        }

        const emptyCompletion = String((error as { message?: string }).message || "").includes("empty completion")
        if ((isRetryableModelError(error) || emptyCompletion || jsonValidationFailure) && model !== GROQ_MODELS[GROQ_MODELS.length - 1]) {
          console.warn(`[GROQ FALLBACK] ${model} failed; trying ${GROQ_MODELS[GROQ_MODELS.indexOf(model) + 1]}.`)
          break
        }
        throw error
      }
    }
  }
  throw lastError || new Error("Groq generation failed for all configured models.")
}
async function optionalGroqCompletion(groq: Groq | null, messages: GroqMessages, max_tokens: number, temperature: number, jsonMode = false): Promise<string | null> {
  if (!groq) return null
  try { return await groqCompletion(groq, messages, max_tokens, temperature, jsonMode) }
  catch (error: unknown) {
    const err = error as { status?: number; code?: string }
    console.warn("Free script provider unavailable; using local category template.", {
      errorCategory: err.status === 429 ? "rate_limited" : "provider_unavailable",
      cause: typeof err.code === "string" ? err.code : String(err.status || "unknown"),
    })
    return null
  }
}

function makeLocalScriptData(topic: string, subcategory: string, language: string, targetSeconds: number, sceneCount: number, profile: { engine: string; visualDirection: string }): ScriptFields { return makeLocalScriptTemplate(topic, subcategory, language, targetSeconds, sceneCount, profile); }

function extractJSON(raw: string): unknown {
  const text = raw.replace(/<think>[\s\S]*?<\/think>/gi,"").replace(/```(?:json)?\s*/gi,"").replace(/```\s*/g,"").trim()
  try { return JSON.parse(text) } catch {}
  const s = text.indexOf("{"), e = text.lastIndexOf("}")
  if (s !== -1 && e > s) {
    try { return JSON.parse(text.slice(s, e+1)) } catch {}
    try { return JSON.parse(text.slice(s, e+1).replace(/\r?\n/g," ").replace(/\t/g," ")) } catch {}
  }
  throw new Error("No valid JSON in response")
}

function getSubcategory(catKey: string, requested?: string): { subKey: string; subConfig: SubcategoryTemplate } {
  const cat = SUBCATEGORIES[catKey]
  if (!cat) throw new Error("Unsupported category.")
  const subs = cat.sub
  const subKey = requested ?? subs[Math.floor(Math.random() * subs.length)]
  const selected = cat[subKey]
  if (!subs.includes(subKey) || !selected || Array.isArray(selected)) throw new Error("Subcategory does not belong to the selected category.")
  return { subKey, subConfig: selected }
}

function isRecord(value: unknown): value is ScriptFields {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function textValue(value: unknown): string {
  return typeof value === "string" ? value : ""
}

export async function POST(req: NextRequest) {
  try {
    if (!(await getServerSession(authOptions))) return NextResponse.json({ success: false, error: "Please log in first.", code: "UNAUTHORIZED" }, { status: 401 })
    const body = await req.json()
    if (!isRecord(body)) return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
    const { topic, language, channelName, category, subcategory, subCategory, mode, engine: requestedEngine, generate30Day } = body
    if (typeof topic !== "string" || !topic.trim() || topic.length > 500) return NextResponse.json({ error: "Topic must be 1–500 characters." }, { status: 400 })
    if (mode !== undefined && (typeof mode !== "string" || !["shorts", "long"].includes(mode))) return NextResponse.json({ error: "Video type must be shorts or long." }, { status: 400 })
    const groq = process.env.GROQ_API_KEY ? new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: 30_000, maxRetries: 0 }) : null

    if (typeof category !== "string" || !category.trim()) {
      return NextResponse.json({ error: "Category is required." }, { status: 400 })
    }
    const categoryName = category
    const requestedCategoryKey = categoryName.trim().toLowerCase()
    const requestedSubcategory = typeof subcategory === "string" ? subcategory : typeof subCategory === "string" ? subCategory : undefined
    const selection = resolveStudioSelection(requestedCategoryKey, requestedSubcategory, typeof requestedEngine === "string" ? requestedEngine : undefined)
    if (!selection.ok) return NextResponse.json({ error: selection.error, errorCategory: "unsupported_category_selection" }, { status: 400 })
    const { categoryKey, subcategoryId: subKey, profileCategoryId, profile } = selection
    const catKey = categoryKey
    const catalogProfile = getStudioSubcategory(profileCategoryId)
    const config = getCategoryConfig(profileCategoryId)
    const isShorts = mode === "shorts"
    const lang = typeof language === "string" ? language : "Hindi"
    const channel = typeof channelName === "string" ? channelName : "My Channel"
    const targetDurationSeconds = Number.isFinite(Number(body.targetDurationSeconds))
      ? Math.round(Number(body.targetDurationSeconds))
      : isShorts ? 40 : 180
    const durationBounds = isShorts ? [15, 90] : [60, 900]
    if (targetDurationSeconds < durationBounds[0] || targetDurationSeconds > durationBounds[1]) {
      return NextResponse.json({ error: `Target duration must be between ${durationBounds[0]} and ${durationBounds[1]} seconds for this format.` }, { status: 400 })
    }
    const sceneBounds = isShorts ? profile.sceneCount.shorts : profile.sceneCount.long
    const requestedSceneCount = Number.isInteger(Number(body.sceneCount)) ? Number(body.sceneCount) : Math.round((sceneBounds[0] + sceneBounds[1]) / 2)
    if (requestedSceneCount < sceneBounds[0] || requestedSceneCount > sceneBounds[1]) {
      return NextResponse.json({ error: `Scene count must be between ${sceneBounds[0]} and ${sceneBounds[1]} for this format.` }, { status: 400 })
    }

    const { subConfig } = getSubcategory(categoryKey, subKey)
    const hookStyle = subConfig.hooks.join(" | ")
    const titleFormula: string = subConfig.title || "[TOPIC] Ye Jaanna Zaroori Tha"
    const musicMood: string = subConfig.music || "cinematic ambient"
    const seoTitle = titleFormula.replace("[TOPIC]", topic.slice(0, 30))

    console.log(`[CATEGORY] \u{1F4C1} Category: ${catKey} | Sub: ${subKey} | Music: ${musicMood}`)

    if (generate30Day) {
      const subs = SUBCATEGORIES[catKey].sub
      const raw = await optionalGroqCompletion(groq, [{
        role: "user",
        content: `Generate 30 unique YouTube Shorts topics for "${topic}" in ${lang}.
Category: ${catKey} | Rotate through these subcategories: ${subs.join(", ")}
Each topic MUST be a different subcategory. Return JSON array ONLY:
[{"day":1,"topic":"...","subcategory":"${subs[0]}","hook":"opening line Hindi","title":"SEO title"}]`
      }], 2500, 0.95)
      const schedule = raw ? extractJSON(raw) : Array.from({ length: 30 }, (_, index) => ({ day: index + 1, topic: `${topic}: ${subs[index % subs.length].replace(/_/g, " ")}`, subcategory: subs[index % subs.length], hook: "Explore the topic with care and context.", title: `${topic}: ${subs[index % subs.length].replace(/_/g, " ")}` }))
      return NextResponse.json({ success: true, fallbackUsed: raw ? null : "local-template", schedule30Day: Array.isArray(schedule) ? schedule : [] })
    }

    const raw = await optionalGroqCompletion(groq, [
      {
        role: "system",
        content: `You are an expert YouTube Shorts scriptwriter. Create an accurate, engaging script in ${lang}.
Context: category ${catKey}; subcategory ${subKey}; topic "${topic}"; channel "${channel}".
Creative direction: tone ${profile.scriptTone}; audience ${profile.targetAudience}; hook ${profile.hookStyle}; structure ${profile.sceneStructure}; pacing ${profile.scenePacing}; visuals ${profile.visualDirection}; voice ${profile.voiceStyle}; music ${musicMood}.
Rules:
- Target ${targetDurationSeconds} seconds. Write ${Math.round(targetDurationSeconds * 2.2)} approximate spoken words.
- Script must contain ${Math.max(isShorts ? 50 : 150, Math.floor(targetDurationSeconds * 1.6))}-${Math.min(isShorts ? 145 : 900, Math.ceil(targetDurationSeconds * 2.8))} spoken words.
- Return exactly ${requestedSceneCount} scenes. Scene narration must partition the script in order and cover it completely without omissions or additions.
- Each scene needs non-empty narration, visualDirection, onScreenText, transition. Visuals must literally depict that scene's meaning; avoid generic stock directions and repeated shots.
- Never invent facts, statistics, quotes or outcomes. Mark uncertainty. Use [PAUSE] sparingly.
- End with one relevant CTA in ${lang}.
- Title under 60 characters where possible; thumbnail text 2-4 accurate words; 8-15 relevant tags.
- pexelsQuery must be 3-5 concrete English search terms describing the actual visual subject.
Return one valid JSON object only, with keys: title, hook, script, scenes, estimatedDurationSeconds, description, keyPoints, callToAction, pexelsQuery, thumbnailText, thumbnailEmoji, tags, hashtags, chapters, videoMood, subcategory.
The scenes value must be an array of exactly ${requestedSceneCount} objects with keys narration, visualDirection, onScreenText, transition. â€” no explanation, no markdown`
      },
      {
        role: "user",
        content: `Topic: "${topic}"

Return EXACT JSON:
{
  "title": "Create a unique, accurate, topic-specific YouTube title in ${lang}, under 60 characters when possible.",
  "hook": "Write a compelling opening about the actual topic in ${lang}. Avoid unsupported claims.",
  "script": "Write an original, natural spoken script in ${lang} based on the topic. Start with a relevant hook, use [PAUSE] sparingly, and do not invent facts. Keep it on one line.",
  "scenes": [{"narration":"spoken scene text","visualDirection":"specific visual matching this scene","onScreenText":"short readable phrase","transition":"cut or dissolve"}],
  "estimatedDurationSeconds": 40,
  "description": "Write a useful, topic-specific YouTube description in ${lang}. Explain what the video covers, include relevant search phrases naturally, and add a short CTA. Do not invent facts or force unrelated hashtags.",
  "keyPoints": ["point1","point2","point3","point4","point5"],
  "callToAction": "Subscribe CTA in ${lang}",
  "pexelsQuery": "3-4 English words for ${catKey} ${subKey} footage",
  "thumbnailText": "3 WORDS ALL CAPS",
  "thumbnailEmoji": "1 emoji",
  "tags": ["${topic}", "${catKey}", "${subKey.replace(/_/g, " ")}"],
  "hashtags": ["#topic", "#category", "#shorts"],
  "chapters": ["0:00 - Hook","0:15 - Main Point","0:40 - Conclusion"],
  "videoMood": "${musicMood}",
  "subcategory": "${subKey}"
}`
      }
    ], isShorts ? 1600 : 2400, 0.55, true)

    let parsedScript: unknown = null
    if (raw) {
      try {
        parsedScript = extractJSON(raw)
      } catch {
        console.warn("[SCRIPT FALLBACK] Groq returned invalid JSON; using local template.")
      }
    }

    const groqScriptData = isRecord(parsedScript) ? parsedScript : null
    const groqScript = textValue(groqScriptData?.script).trim()
    const groqWordCount = groqScript.split(/\s+/).filter(Boolean).length
    const groqMinWords = Math.max(20, Math.floor(targetDurationSeconds * 1.0))
    const groqMaxWords = Math.min(isShorts ? 250 : 3000, Math.ceil(targetDurationSeconds * 2.8))

    const groqScenes = Array.isArray(groqScriptData?.scenes) ? groqScriptData!.scenes : []
    const groqScenesValid = groqScenes.length === requestedSceneCount && groqScenes.every((scene) =>
      isRecord(scene) &&
      Boolean(textValue(scene.narration).trim()) &&
      Boolean(textValue(scene.visualDirection).trim()) &&
      Boolean(textValue(scene.onScreenText).trim()) &&
      Boolean(textValue(scene.transition).trim())
    ) && validateSceneCoverage(groqScript, groqScenes).valid

    const useGroqScript = Boolean(
      groqScriptData &&
      groqScript &&
      groqWordCount >= groqMinWords &&
      groqWordCount <= groqMaxWords &&
      groqScenesValid &&
      textValue(groqScriptData.hook).trim()
    )

    const scriptProvider = useGroqScript ? "groq" : "local-template"
    const scriptData: ScriptFields = useGroqScript
      ? groqScriptData!
      : makeLocalScriptData(topic, subKey, lang, targetDurationSeconds, requestedSceneCount, profile)

    if (!useGroqScript) {
      console.warn("[SCRIPT FALLBACK] Using deterministic local template.", {
        reason: raw ? "provider_output_failed_validation" : "provider_unavailable_or_empty",
        providerResponsePresent: Boolean(raw),
        words: groqWordCount, minimum: groqMinWords, maximum: groqMaxWords,
        scenes: groqScenes.length, expectedScenes: requestedSceneCount,
        hasHook: Boolean(textValue(groqScriptData?.hook).trim()),
        scenesValid: groqScenesValid,
        coverage: groqScript ? validateSceneCoverage(groqScript, groqScenes) : null,
        fallbackScriptWords: textValue(scriptData.script).trim().split(/\s+/).filter(Boolean).length,
      })
    }
    if (!textValue(scriptData.script).trim()) throw new Error("Script provider returned no script.")

    const clean = (s: string) => (s||"")
      .replace(/\u2014|\u2013/g,", ").replace(/\u2018|\u2019|\u201C|\u201D/g,"")
      .replace(/[^\x20-\x7E\u0900-\u097F\u0964\u0965\n.,!?;: [\]]/g," ")
      .replace(/\s+/g," ").trim()

    const generatedScript = clean(textValue(scriptData.script))
    const scriptWords = generatedScript.split(/\s+/).filter(Boolean).length
    const minWords = Math.max(20, Math.floor(targetDurationSeconds * 1.0))
    const maxWords = Math.min(isShorts ? 250 : 3000, Math.ceil(targetDurationSeconds * 2.8))
    if (scriptWords < minWords || scriptWords > maxWords) {
      throw new Error(`Generated script length (${scriptWords} words) does not fit the selected ${isShorts ? "Shorts" : "Long video"} format.`)
    }
    const scenes = Array.isArray(scriptData.scenes) ? scriptData.scenes.filter((scene) =>
      isRecord(scene) && textValue(scene.narration).trim() && textValue(scene.visualDirection).trim() &&
      textValue(scene.onScreenText).trim() && textValue(scene.transition).trim()
    ) : []
    if (scenes.length !== requestedSceneCount) throw new Error(`Script provider returned ${scenes.length} scenes; ${requestedSceneCount} were requested.`)
    const generatedTitle = clean(textValue(scriptData.title)) || seoTitle
    const hashtagCandidates = Array.isArray(scriptData.hashtags) && scriptData.hashtags.length
      ? scriptData.hashtags
      : Array.isArray(scriptData.tags) ? scriptData.tags.slice(0, 5) : [topic, catKey, subKey]
    const generatedHashtags = hashtagCandidates
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.startsWith("#") ? value : `#${value}`)
      .map((value) => value.replace(/[^#\p{L}\p{N}_]/gu, ""))
      .filter((value) => value.length > 1)
      .slice(0, 8)
    const generatedDescriptionBase = clean(textValue(scriptData.description)) || clean(`Explore ${topic} through its ${subKey.replace(/_/g, " ")} context, key ideas, practical examples, and limitations. Subscribe for more topic-focused videos.`)
    const generatedDescription = generatedHashtags.length && !generatedDescriptionBase.includes(generatedHashtags[0])
      ? `${generatedDescriptionBase}\n\n${generatedHashtags.join(" ")}`
      : generatedDescriptionBase
    const variationSeed = textValue(scriptData.variationSeed) || randomUUID()
    const generatedHook = clean(textValue(scriptData.hook))
    if (!generatedHook) throw new Error("Script provider returned no topic-specific hook.")
    const finalSentence = generatedScript.match(/[^.!?।]+[.!?।]["'”’)}\]]*$/u)?.[0]?.trim() || ""
    const initialDoc = {
      script: generatedScript,
      hook: generatedHook,
      conclusion: clean(textValue(scriptData.conclusion)) || finalSentence,
      cta: clean(textValue(scriptData.callToAction)),
      scenes: scenes.map((scene) => ({ narration: clean(textValue(scene.narration)), visualDirection: clean(textValue(scene.visualDirection)) })),
    }
    let scriptDoc = initialDoc
    let scriptValidation = validateScriptDoc(scriptDoc, { targetDurationSeconds, tolerance: 0.35, voiceSettings: { sceneCount: scenes.length } })
    for (let repair = 0; !scriptValidation.valid && repair < 2; repair += 1) {
      scriptDoc = repairScriptDoc(scriptDoc)
      scriptValidation = validateScriptDoc(scriptDoc, { targetDurationSeconds, tolerance: 0.35, voiceSettings: { sceneCount: scenes.length } })
    }
    if (!scriptValidation.valid) {
      return NextResponse.json({ success: false, error: "Generated script needs editing before rendering.", validation: scriptValidation.issues, script: generatedScript }, { status: 422 })
    }
    const generatedThumbnailText = textValue(scriptData.thumbnailText)
      .replace(/[^A-Z0-9\s]/gi,"").toUpperCase().trim().split(/\s+/).slice(0,4).join(" ")

    return NextResponse.json({
      success:      true,
      title: generatedTitle,
      script: generatedScript,
      scenes,
      estimatedDurationSeconds: Math.round(scriptValidation.estimate.estimatedDurationSeconds),
      description: generatedDescription,
      hook: generatedHook,
      keyPoints: Array.isArray(scriptData.keyPoints) ? scriptData.keyPoints.filter((value): value is string => typeof value === "string") : [],
      callToAction: textValue(scriptData.callToAction),
      chapters: targetDurationSeconds >= 300 ? splitIntoChapters(generatedScript, 180) : Array.isArray(scriptData.chapters) ? scriptData.chapters.filter((value): value is string => typeof value === "string") : [],
      scriptValidation: { valid: scriptValidation.valid, issues: scriptValidation.issues, estimatedDurationSeconds: scriptValidation.estimate.estimatedDurationSeconds, durationCalibration: scriptValidation.estimate.calibration },
      tags: Array.isArray(scriptData.tags) ? [...new Set(scriptData.tags.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean))].slice(0, 15) : [],
      hashtags: generatedHashtags,
      variationSeed,
      scriptVariant: Number.isInteger(scriptData.scriptVariant) ? scriptData.scriptVariant : null,
      engine: profile.engine,
      scriptProvider,
      profileId: profile.id,
      targetDurationSeconds,
      sceneCount: requestedSceneCount,
      voiceStyle:   config.voiceStyle,
      visualStyle:  config.visualStyle,
      musicCategory: catalogProfile?.musicCategory || config.musicCategory,
      videoMood: textValue(scriptData.videoMood) || musicMood,
      category:     catKey,
      subcategory:  subKey,
      thumbnail: {
        boldText: generatedThumbnailText || seoTitle.toUpperCase().split(/\s+/).slice(0,3).join(" "),
        emoji: textValue(scriptData.thumbnailEmoji) || "\u{1F525}",
      },
    })
  } catch (error: unknown) {
    const err = error as { status?: unknown; code?: unknown; name?: string; message?: string }
    console.error("[SCRIPT GENERATION ERROR]", {
      name: err.name || "Error",
      status: typeof err.status === "number" ? err.status : undefined,
      code: typeof err.code === "string" ? err.code : undefined,
      message: typeof err.message === "string"
        ? err.message.replace(/(?:gsk_[A-Za-z0-9_\-]+|Bearer\s+[A-Za-z0-9_\-]+|key=[A-Za-z0-9_\-]+)/gi, "[REDACTED]")
        : "Unknown script error",
    })
    return NextResponse.json({ success: false, error: "Script generation failed. Check provider configuration and model availability." }, { status: 502 })
  }
}








