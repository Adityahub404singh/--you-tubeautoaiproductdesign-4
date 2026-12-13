export interface CategoryBlueprint {
  topics: string[];
  hookFormula: string;
  visualDirection: string;
  cameraMovement: string;
  colorGrade: string;
  pacing: string;
}

const CATEGORY_BLUEPRINTS: Record<string, CategoryBlueprint> = {
  cinematic: {
    topics: [
      "3 Hidden Decisions That Quietly Changed Modern History",
      "Why Most People Never Notice the Turning Point of Their Own Life",
      "The Untold Engineering Secret Behind the World's Most Impossible City",
      "How One Single Night Rewired Global Power Forever",
    ],
    hookFormula: "Open with a vivid sensory contrast in 2 sentences that creates an immediate curiosity gap.",
    visualDirection: "Ultra-detailed 35mm cinema film look, dramatic chiaroscuro rim lighting, shallow depth of field, atmospheric volumetric dust and rain reflections",
    cameraMovement: "Slow dolly push-in, sweeping aerial establishing shots, steady macro close-ups",
    colorGrade: "Teal and warm amber cinema LUT, rich deep shadows, high dynamic contrast",
    pacing: "Deliberate 3.5-second visual cuts synced to dramatic pauses",
  },
  "ai-generated": {
    topics: [
      "What Earth Will Actually Look Like in the Year 2095",
      "Inside the Secret AI Lab Designing Self-Evolving Cities",
      "5 Mind-Bending Paradoxes That Break Human Intuition",
      "If Ancient Rome Had Modern Artificial Intelligence",
    ],
    hookFormula: "Start with an impossible 'What if' visual premise that forces the viewer to picture the scene immediately.",
    visualDirection: "Hyper-realistic futuristic concept art, Octane 8K render aesthetic, luminous holographic accents, intricate architectural scale",
    cameraMovement: "Smooth parallax camera glide, dynamic forward zoom through environment",
    colorGrade: "Neon obsidian, electric cyan, and warm gold highlights",
    pacing: "Fast 2.5-second high-impact visual reveals",
  },
  "3d-animation": {
    topics: [
      "How a Single Jet Engine Generates Enough Power to Lift 400 Tons",
      "What Happens Inside Your Brain During the First 10 Seconds of Fear",
      "Why Deep-Sea Submarines Are Built Like Spheres Instead of Tubes",
      "Inside a Nuclear Reactor: Step-by-Step 3D Breakdown",
    ],
    hookFormula: "Lead with a surprising physical scale or hidden internal mechanism most people misunderstand.",
    visualDirection: "Clean studio 3D cutaway render, physically based textures, crisp rim lighting on dark matte backdrop, glowing energy pathways",
    cameraMovement: "360-degree orbital inspection, smooth X-ray cross-section reveal",
    colorGrade: "Clean high-contrast studio slate with vibrant accent highlights",
    pacing: "Clear step-by-step 3-second mechanical transitions",
  },
  typography: {
    topics: [
      "4 Dark Psychology Rules People Use to Command Any Room",
      "The 5-Minute Morning Rule That Doubles Deep Focus",
      "3 Brutal Money Truths Nobody Teaches You in Your 20s",
      "Why High Performers Never Explain Their Next Move",
    ],
    hookFormula: "Hit with a sharp, contrarian truth in under 12 words that challenges a common habit.",
    visualDirection: "Minimalist luxury editorial dark background, subtle moving light streaks, bold kinetic typography focal space, textured grain",
    cameraMovement: "Subtle micro-zoom and rhythmic pulse synced to voice cadence",
    colorGrade: "Deep charcoal noir, crisp ivory, and gold accent strokes",
    pacing: "Punchy 2-second rhythm matching short spoken sentences",
  },
  faceless: {
    topics: [
      "5 Quiet Habits That Make You Instantly More Respected",
      "The Psychological Trick That Stops Overthinking in 30 Seconds",
      "3 Signs Someone Is Secretly Testing Your Boundaries",
      "How to Speak With Calm Authority When Everyone Else Panics",
    ],
    hookFormula: "Call out a relatable hidden behavior the viewer experienced today.",
    visualDirection: "Moody atmospheric B-roll, silhouette figures in modern architecture, rain-streaked glass, luxury minimalist desk aesthetics",
    cameraMovement: "Smooth gimbal tracking shot, slow moody pan",
    colorGrade: "Moody desaturated warm bronze and deep midnight blue",
    pacing: "Clean 3-second narrative cuts with breathing room",
  },
};

export function resolveCategoryBlueprint(categoryId: string, subcategoryName?: string): CategoryBlueprint {
  const key = (categoryId || "").toLowerCase();
  let base = CATEGORY_BLUEPRINTS.cinematic;
  if (key.includes("ai")) base = CATEGORY_BLUEPRINTS["ai-generated"];
  else if (key.includes("3d") || key.includes("anim")) base = CATEGORY_BLUEPRINTS["3d-animation"];
  else if (key.includes("typo")) base = CATEGORY_BLUEPRINTS.typography;
  else if (key.includes("faceless") || key.includes("trend")) base = CATEGORY_BLUEPRINTS.faceless;

  if (!subcategoryName) return base;

  const cleanSub = subcategoryName.replace(/[-_]+/g, " ").trim();
  const titleSub = cleanSub.charAt(0).toUpperCase() + cleanSub.slice(1);

  return {
    ...base,
    topics: [
      `3 Hidden Secrets About ${titleSub} Most People Completely Miss`,
      `How ${titleSub} Actually Works Behind the Scenes`,
      `The Untold Story of ${titleSub} That Changed Everything`,
      `5 Rules of ${titleSub} That Separate Experts From Beginners`,
    ],
    visualDirection: `${titleSub} theme — ${base.visualDirection}`,
  };
}

export function pickNextCategoryTopic(
  categoryId: string,
  subcategoryName?: string,
  currentTopic?: string
): string {
  const bp = resolveCategoryBlueprint(categoryId, subcategoryName);
  const candidates = bp.topics.filter(
    (t) => t.toLowerCase() !== (currentTopic || "").trim().toLowerCase()
  );
  const pool = candidates.length > 0 ? candidates : bp.topics;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function enrichSceneVisualPrompt(params: {
  narration: string;
  existingPrompt?: string;
  categoryId: string;
  subcategoryName?: string;
  visualStyleGuide?: string;
  sceneIndex: number;
}): string {
  const bp = resolveCategoryBlueprint(params.categoryId, params.subcategoryName);
  const coreSubject = (params.existingPrompt || params.narration || "").trim();
  const styleAnchor = params.visualStyleGuide || bp.visualDirection;
  const shotType =
    params.sceneIndex === 0
      ? "Dramatic opening hook hero shot"
      : params.sceneIndex % 2 === 1
      ? "Detailed mid-action storytelling shot"
      : "Cinematic wide atmospheric shot";

  // Avoid duplicating style tags if already enriched
  if (coreSubject.includes("Camera:") && coreSubject.includes("Grade:")) {
    return coreSubject;
  }

  return `${shotType}: ${coreSubject}. Style: ${styleAnchor}. Camera: ${bp.cameraMovement}. Grade: ${bp.colorGrade}. Ultra-sharp 1080p HD, no text watermarks.`;
}