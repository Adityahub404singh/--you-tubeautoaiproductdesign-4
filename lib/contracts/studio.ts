import { z } from "zod";

export const EngineIdSchema = z.enum(["procedural", "pollinations", "stock", "motion-graphics", "imported-clip"]);
export const ProvenanceKindSchema = z.enum(["ai-generated", "stock", "procedural", "user-upload", "cached"]);

export const ProviderCapabilitySchema = z.object({
  provider: z.string().min(1),
  capability: z.enum(["llm", "tts", "image", "video", "music", "sfx", "trends", "storage", "publish"]),
  models: z.array(z.string()).or(z.literal("unknown")),
  languages: z.array(z.string()).or(z.literal("unknown")),
  maxDurationSec: z.number().positive().nullable(),
  maxResolution: z.string().nullable(),
  estCost: z.number().nonnegative().nullable(),
  free: z.boolean(),
});

export const ProviderHealthSchema = z.object({
  available: z.boolean().nullable(),
  lastCheckedAt: z.string().datetime().nullable(),
  error: z.string().nullable(),
  checked: z.boolean(),
});

export const VoiceSettingsSchema = z.object({
  provider: z.string().default("edge-tts"),
  voiceId: z.string().optional(),
  language: z.string().optional(),
  rate: z.string().optional(),
  pitch: z.string().optional(),
  volume: z.number().min(0).max(2).optional(),
  style: z.string().optional(),
  emotion: z.string().optional(),
  pauseProfile: z.record(z.string(), z.number().nonnegative()).optional(),
  pronunciationLexicon: z.record(z.string(), z.string()).default({}),
  consistencyKey: z.string().optional(),
});

export const ScriptSceneSchema = z.object({
  sceneNumber: z.number().int().positive(),
  narration: z.string(),
  purpose: z.string().optional(),
  visualDescription: z.string(),
  imagePrompt: z.string().optional(),
  videoPrompt: z.string().optional(),
  cameraAngle: z.string().optional(),
  cameraMovement: z.string().optional(),
  lighting: z.string().optional(),
  environment: z.string().optional(),
  characterNotes: z.string().optional(),
  animationInstructions: z.string().optional(),
  durationSeconds: z.number().positive().optional(),
  transition: z.string().optional(),
  soundEffects: z.array(z.string()).default([]),
});

export const ScriptDocSchema = z.object({
  topic: z.string().min(1),
  audience: z.string().default("general audience"),
  categoryId: z.string().min(1),
  subcategoryId: z.string().min(1),
  objective: z.string().default("inform"),
  hookType: z.string().default("curiosity"),
  hook: z.string().min(1),
  intro: z.string().default(""),
  narrative: z.string().default(""),
  scenes: z.array(ScriptSceneSchema).min(1),
  transitions: z.array(z.string()).default([]),
  conclusion: z.string().min(1),
  cta: z.string().default(""),
  estimatedDurationSec: z.number().positive(),
  script: z.string().min(1),
  factualClaims: z.array(z.object({ claim: z.string(), verified: z.boolean(), source: z.string().nullable() })).default([]),
});

export const SceneSchema = ScriptSceneSchema.extend({
  id: z.string().optional(),
  projectId: z.string().optional(),
  status: z.enum(["draft", "planned", "generating", "complete", "failed"]).default("draft"),
});

export const AssetRecordSchema = z.object({
  id: z.string().optional(),
  projectId: z.string().optional(),
  provider: z.string(),
  model: z.string().nullable(),
  kind: ProvenanceKindSchema,
  license: z.string().nullable(),
  createdAt: z.string().datetime(),
  mimeType: z.string(),
  storageKey: z.string(),
  sha256: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export const RenderJobSchema = z.object({
  id: z.string().optional(),
  projectId: z.string(),
  status: z.enum(["queued", "active", "complete", "failed", "cancelled"]),
  stage: z.string(),
  progress: z.number().int().min(0).max(100),
  attempt: z.number().int().nonnegative().default(0),
  errorCode: z.string().nullable().default(null),
});

export const PublishRecordSchema = z.object({
  id: z.string().optional(),
  projectId: z.string(),
  platform: z.enum(["youtube", "instagram"]),
  state: z.enum(["draft", "preview", "approved", "scheduled", "publishing", "published", "failed"]),
  userApproved: z.boolean().default(false),
  approvedAt: z.string().datetime().nullable().default(null),
  scheduledAt: z.string().datetime().nullable().default(null),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export const CategorySchema = z.object({ id: z.string(), name: z.string(), version: z.number().int().positive(), order: z.number().int().nonnegative(), facelessDefault: z.boolean() });
export const SubcategorySchema = z.object({ id: z.string(), categoryId: z.string(), name: z.string(), version: z.number().int().positive(), faceless: z.boolean(), visualEngines: z.array(z.object({ id: EngineIdSchema, availability: z.enum(["available", "conditional", "limited"]), label: z.string() })) });
export const PresetSchema = z.object({ id: z.string(), kind: z.enum(["format", "duration", "caption", "voice-style"]), version: z.number().int().positive(), config: z.record(z.string(), z.unknown()) });

export const ProjectSchema = z.object({
  id: z.string().optional(),
  topic: z.string().min(1),
  categoryId: z.string().min(1),
  subcategoryId: z.string().min(1),
  language: z.string().default("unknown"),
  targetDurationSec: z.number().positive(),
  formatPresetId: z.string().default("vertical-1080"),
  status: z.enum(["draft", "generating", "ready", "failed", "archived"]).default("draft"),
  settings: z.record(z.string(), z.unknown()).default({}),
});

export type Project = z.infer<typeof ProjectSchema>;
export type ScriptDoc = z.infer<typeof ScriptDocSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type AssetRecord = z.infer<typeof AssetRecordSchema>;
export type RenderJob = z.infer<typeof RenderJobSchema>;
export type PublishRecord = z.infer<typeof PublishRecordSchema>;
export type ProviderCapability = z.infer<typeof ProviderCapabilitySchema>;
