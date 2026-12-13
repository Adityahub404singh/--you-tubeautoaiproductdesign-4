import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { SUBCATEGORIES as previousCategories } from "../archive/category-registry.original.mjs";

const definitions = [
  ["cinematic", "Cinematic", "cinematic", "measured-documentary", "documentary", "documentary", false, "stock:conditional,procedural:available,motion-graphics:limited,imported-clip:limited", "cinematic storytelling|luxury|travel|nature|cars|business documentaries|historical documentaries|motivational cinema|emotional storytelling|dark cinematic|realistic film scenes|architecture and lifestyle"],
  ["ai-generated", "AI Generated", "genai", "clear-explanatory", "natural", "modern-social", false, "pollinations:limited,procedural:available,imported-clip:limited", "text-to-video|image-to-video|AI-generated scenes|AI storytelling|AI characters|AI environments|AI advertisements|AI product videos|AI news explainers|AI fantasy|AI science fiction|AI horror|AI POV"],
  ["animation", "3D and Animation", "animation", "visual-explainer", "conversational", "animated", false, "procedural:available,motion-graphics:limited,imported-clip:limited", "realistic 3D|stylized 3D|original animated characters|3D environments|3D product animation|3D explainer videos|2D animation|cartoon animation|motion graphics|abstract animation|whiteboard animation|infographic animation"],
  ["typography", "Typography and Faceless", "typography", "concise-reflective", "calm", "kinetic", true, "procedural:available,motion-graphics:available", "kinetic typography|animated quotes|motivational typography|stoicism|psychology|philosophy|business facts|finance facts|educational typography|minimal typography|text-based storytelling|typography with animated objects|typography with abstract elements|typography with sound synchronization"],
  ["faceless", "Faceless Content", "faceless", "evidence-aware", "documentary", "documentary", true, "procedural:available,motion-graphics:available,stock:conditional", "facts|mystery|horror stories|history|science|technology|psychology|finance|business|motivation|Reddit-style stories|educational explainers|documentary voiceovers|cinematic B-roll storytelling"],
  ["trending", "Trending", "trending", "source-aware-current", "natural", "modern-social", true, "procedural:available,motion-graphics:available,stock:conditional", "AI trends|technology trends|social media trends|current topics|trending educational topics|viral storytelling formats|trending products|popular content formats|news explainers"],
  ["additional", "Additional", "additional", "useful-practical", "conversational", "minimal", false, "procedural:available,motion-graphics:limited,stock:conditional,imported-clip:limited", "tutorials|how-to videos|product reviews|app demonstrations|gaming videos|travel guides|food videos|fitness education|real estate|corporate presentations|brand advertisements|historical timelines|maps and geographical storytelling"],
];

const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const engineSpec = (text) => text.split(",").map((item) => {
  const [id, availability] = item.split(":");
  return { id, availability, label: availability === "available" ? "Available in free mode" : "Limited in free mode" };
});

const categories = definitions.map(([id, name, , , , , faceless, , labels], order) => ({
  id, name, order, version: 1, facelessDefault: faceless,
  subcategoryIds: labels.split("|").map((label) => `${id}-${slug(label)}`),
}));

const subcategories = definitions.flatMap(([categoryId, , legacyEngine, scriptStyle, voiceStyle, captionPreset, faceless, engines, labels]) =>
  labels.split("|").map((name, index) => {
    const id = `${categoryId}-${slug(name)}`;
    const visualEngines = engineSpec(engines);
    const textToVideo = id === "ai-generated-text-to-video";
    return {
      id, categoryId, name, version: 1, order: index,
      scriptTemplate: `${scriptStyle}: introduce the specific topic, build a clear narrative, and finish with a complete conclusion and call to action.`,
      hookTypes: ["curiosity", "question", "problem", "story-opening", "educational-promise"],
      sceneRules: { requireNarrationOrPurpose: true, relevanceRequired: true, maintainStyleBible: true },
      visualStyleGuide: `${name}; coherent palette, lighting, camera grammar, and scene-to-scene continuity.`,
      defaultVoiceStyle: voiceStyle, captionPreset,
      musicCategory: ["horror", "suspense", "emotional", "motivational", "documentary", "corporate", "ambient"][index % 7],
      thumbnailTheme: { palette: ["#10131C", "#E7B75A"], textLimitWords: 4 },
      faceless: Boolean(faceless || /typography|faceless|facts|maps|infographic|whiteboard|abstract/.test(id)),
      legacyEngine,
      visualEngines: textToVideo ? visualEngines.filter((engine) => engine.id === "imported-clip") : visualEngines,
      freeModeNote: textToVideo ? "Text-to-video is unavailable in free mode; import an externally generated clip." : "Unavailable engines are shown as limited and are never silently substituted.",
    };
  }),
);

const catalog = {
  version: 1,
  generatedAt: "seed-v1",
  categories,
  subcategories,
  aliases: {
    psychology: "typography-psychology", motivation: "typography-motivational-typography",
    stoicism: "typography-stoicism", quotes: "typography-animated-quotes",
    businesslessons: "typography-business-facts", storytelling: "typography-text-based-storytelling",
    startupstories: "cinematic-business-documentaries", businessdocumentary: "cinematic-business-documentaries",
    history: "cinematic-historical-documentaries", luxury: "cinematic-luxury", travel: "cinematic-travel",
    emotionalstories: "cinematic-emotional-storytelling", pov: "ai-generated-ai-pov",
    characterseries: "ai-generated-ai-characters", horror: "ai-generated-ai-horror",
    scifi: "ai-generated-ai-science-fiction", fantasy: "ai-generated-ai-fantasy",
    aiinfluencer: "ai-generated-ai-characters", ainews: "ai-generated-ai-news-explainers",
    general: "faceless-educational-explainers",
  },
  legacyCategories: Object.fromEntries(Object.keys({
    psychology: 1, motivation: 1, businesslessons: 1, storytelling: 1, history: 1,
    ainews: 1, startupstories: 1, luxury: 1, quotes: 1, stoicism: 1, pov: 1, general: 1,
  }).filter((id) => previousCategories[id]).map((id) => [id, {
    subcategoryIds: previousCategories[id].sub,
    subcategories: Object.fromEntries(previousCategories[id].sub.map((subId) => {
      const template = previousCategories[id][subId];
      return [subId, { hooks: template.hooks, title: template.title, music: template.music }];
    })),
  }])),
  formatPresets: [
    { id: "vertical-1080", aspectRatio: "9:16", width: 1080, height: 1920, platform: ["shorts", "reels"] },
    { id: "landscape-1080", aspectRatio: "16:9", width: 1920, height: 1080, platform: ["youtube-long"] },
    { id: "square-1080", aspectRatio: "1:1", width: 1080, height: 1080, platform: ["social-square"] },
    { id: "portrait-1080", aspectRatio: "4:5", width: 1080, height: 1350, platform: ["instagram-post"] },
  ],
  durationPresets: [15, 30, 45, 60, 90, 120, 180, 300, 480, 600, 900].map((seconds) => ({ id: `duration-${seconds}`, seconds })),
  captionPresets: ["word-by-word", "karaoke", "cinematic", "minimal", "bold", "highlighted", "documentary", "modern-social", "multilingual"].map((id) => ({ id, enabled: true })),
  voiceStyles: ["natural", "conversational", "cinematic", "documentary", "deep-narrator", "energetic", "motivational", "calm", "suspenseful", "horror", "educational", "professional", "storytelling"].map((id) => ({ id, enabled: true })),
};

const output = path.resolve(process.cwd(), "data", "studio-catalog.json");
await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
console.log(`Built ${categories.length} categories and ${subcategories.length} subcategories.`);
