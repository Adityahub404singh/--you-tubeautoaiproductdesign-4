import catalog from "../data/studio-catalog.json" with { type: "json" };

const aliases = catalog.aliases;
const profileEngines = {
  psychology: "typography", motivation: "typography", stoicism: "typography", quotes: "typography",
  businesslessons: "typography", storytelling: "typography", general: "typography",
  startupstories: "cinematic", businessdocumentary: "cinematic", history: "cinematic",
  luxury: "cinematic", travel: "cinematic", emotionalstories: "cinematic",
  pov: "genai", characterseries: "genai", horror: "genai", scifi: "genai",
  fantasy: "genai", aiinfluencer: "genai", ainews: "genai",
};
const engineSpecificAliases = {
  "cinematic:motivation": "cinematic-motivational-cinema",
  "cinematic:general": "cinematic-cinematic-storytelling",
  "genai:storytelling": "ai-generated-ai-storytelling",
};

function findSubcategory(id) {
  const resolved = aliases[id] || id;
  return catalog.subcategories.find((entry) => entry.id === resolved);
}

function normalizeEngine(value) {
  if (value === "ai") return "genai";
  if (["typography", "cinematic", "genai"].includes(value)) return value;
  if (value === "animation" || value === "trending") return "genai";
  if (value === "faceless") return "typography";
  return "cinematic";
}

function makeProfile(categoryId, engineHint) {
  const selectedEngine = engineHint ? normalizeEngine(engineHint) : profileEngines[categoryId];
  const engineAlias = selectedEngine ? engineSpecificAliases[`${selectedEngine}:${categoryId}`] : null;
  if (selectedEngine && profileEngines[categoryId] && selectedEngine !== profileEngines[categoryId] && !engineAlias) return null;
  const subcategory = findSubcategory(engineAlias || categoryId);
  if (!subcategory) return null;
  if (engineHint && !engineAlias && selectedEngine !== normalizeEngine(subcategory.legacyEngine)) return null;
  const engine = selectedEngine || normalizeEngine(subcategory.legacyEngine);
  return {
    id: `${engine}:${categoryId}`,
    engine,
    categoryId,
    label: subcategory.name,
    description: subcategory.visualStyleGuide,
    scriptTone: subcategory.scriptTemplate,
    targetAudience: "Viewers interested in this topic",
    hookStyle: subcategory.hookTypes.join(", "),
    sceneStructure: "Hook, context, progression, resolution",
    sceneCount: { shorts: [3, 6], long: [6, 14] },
    scenePacing: "Match scene length to narration and keep every visual topic-relevant",
    visualPromptTemplate: subcategory.visualStyleGuide,
    visualDirection: subcategory.visualStyleGuide,
    typographyProfile: subcategory.categoryId === "typography" ? subcategory.id : subcategory.captionPreset,
    voiceStyle: subcategory.defaultVoiceStyle,
    musicProfile: subcategory.musicCategory,
    transitionProfile: "cut-or-dissolve",
    output: {
      aspectRatios: catalog.formatPresets.map((preset) => preset.aspectRatio),
      defaultAspectRatio: "9:16",
      resolutions: [720, 1080],
      defaultResolution: 1080,
      frameRates: [24, 30, 60],
      defaultFrameRate: 30,
    },
    validation: {
      requireVideo: true,
      requireAudibleNarration: true,
      requireAllScenes: true,
      rejectLongBlackFrames: true,
      requireCommercialMusicManifest: true,
    },
  };
}

function makeSubcategoryTemplate(entry) {
  return {
    hooks: entry.hookTypes.map((hook) => `${hook}: make a specific, supportable promise about [TOPIC].`),
    title: `[TOPIC] — ${entry.name}`,
    music: entry.musicCategory,
  };
}

const categoryMenus = Object.fromEntries(catalog.categories.map((category) => {
  const subcategoryEntries = category.subcategoryIds.map((id) => findSubcategory(id)).filter(Boolean);
  return [category.id, {
    sub: category.subcategoryIds,
    ...Object.fromEntries(subcategoryEntries.map((entry) => [entry.id, makeSubcategoryTemplate(entry)])),
  }];
}));
const subcategoryMenus = Object.fromEntries(catalog.subcategories.map((entry) => [entry.id, { sub: [entry.id], [entry.id]: makeSubcategoryTemplate(entry) }]));
const aliasMenus = Object.fromEntries(Object.keys(aliases).map((categoryId) => {
  const legacy = catalog.legacyCategories?.[categoryId];
  if (legacy) return [categoryId, { sub: legacy.subcategoryIds, ...legacy.subcategories }];
  const entry = findSubcategory(categoryId);
  return [categoryId, { sub: [categoryId], [categoryId]: makeSubcategoryTemplate(entry) }];
}));
export const SUBCATEGORIES = Object.freeze({ ...categoryMenus, ...subcategoryMenus, ...aliasMenus });

const profileIds = [...catalog.subcategories.map((entry) => entry.id), ...Object.keys(aliases)];
export const CATEGORY_PROFILES = Object.freeze(Object.fromEntries(profileIds.map((categoryId) => {
  const profile = makeProfile(categoryId);
  return [profile.id, profile];
})));

export function resolveStudioEngine(engine) {
  return normalizeEngine(engine);
}

export function getDefaultStudioEngine(categoryId) {
  const exact = profileEngines[categoryId] || makeProfile(categoryId)?.engine;
  if (exact) return exact;
  const category = catalog.categories.find((entry) => entry.id === categoryId);
  return category ? normalizeEngine(findSubcategory(category.subcategoryIds[0])?.legacyEngine || "cinematic") : "cinematic";
}

export function getCategoryProfile(engine, categoryId) {
  const profile = makeProfile(categoryId, engine);
  if (!profile) return null;
  return profile.engine === resolveStudioEngine(engine || profile.engine) ? profile : null;
}

export function resolveStudioCategoryKey(categoryId) {
  if (typeof categoryId !== "string") return null;
  const key = categoryId.trim().toLowerCase();
  const exactCategory = catalog.categories.find((entry) => entry.id === key);
  if (exactCategory) return exactCategory.id;
  if (SUBCATEGORIES[key]) return key;
  const normalized = key.replace(/[^a-z0-9]/g, "");
  return Object.keys(SUBCATEGORIES).find((candidate) => candidate.replace(/[^a-z0-9]/g, "") === normalized) || null;
}

export function resolveStudioSelection(categoryId, subcategoryId, engineHint) {
  const categoryKey = resolveStudioCategoryKey(categoryId);
  const menu = categoryKey && SUBCATEGORIES[categoryKey];
  if (!menu) return { ok: false, error: `Unsupported category "${String(categoryId)}".` };
  const selectedSubcategoryId = typeof subcategoryId === "string" && subcategoryId ? subcategoryId : menu.sub[0];
  if (!menu.sub.includes(selectedSubcategoryId) || !menu[selectedSubcategoryId]) {
    return { ok: false, error: `Subcategory "${selectedSubcategoryId}" does not belong to category "${categoryKey}".` };
  }
  const isCatalogFamily = catalog.categories.some((entry) => entry.id === categoryKey);
  const profileCategoryId = isCatalogFamily ? selectedSubcategoryId : categoryKey;
  const engine = resolveStudioEngine(engineHint || getDefaultStudioEngine(profileCategoryId));
  const profile = getCategoryProfile(engine, profileCategoryId);
  if (!profile) return { ok: false, error: `Category "${categoryKey}" is not available in the ${engine} engine.` };
  return { ok: true, categoryKey, subcategoryId: selectedSubcategoryId, profileCategoryId, engine, profile };
}

export function getCatalogSubcategory(idOrAlias) {
  return findSubcategory(idOrAlias) || null;
}
