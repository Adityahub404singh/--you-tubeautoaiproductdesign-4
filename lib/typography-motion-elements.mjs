import { createHash } from "node:crypto";

const MOTIFS = [
  "neural-nodes", "signal-pulse", "rising-bars", "data-grid", "timeline",
  "route-map", "editorial-frame", "glitch-scan", "orbit-rings", "quote-rule",
];
const MOTIONS = [
  "slow-drift", "rise", "bounce", "snap", "pulse",
  "sweep", "parallax", "glitch", "orbit", "reveal",
];
const COMPOSITIONS = [
  "top-left", "top-right", "center-stack", "lower-third", "split-frame",
  "diagonal", "side-rail", "full-bleed", "corner-brackets", "timeline-track",
];

export const TYPOGRAPHY_MOTION_ELEMENTS = Object.freeze(
  MOTIFS.flatMap((motif, motifIndex) =>
    MOTIONS.flatMap((motion, motionIndex) =>
      COMPOSITIONS.map((composition, compositionIndex) => Object.freeze({
        id: `motion-${String(motifIndex * 100 + motionIndex * 10 + compositionIndex + 1).padStart(4, "0")}`,
        motif,
        motion,
        composition,
        motifIndex,
        motionIndex,
        compositionIndex,
        intensity: 0.22 + ((motifIndex * 3 + motionIndex + compositionIndex) % 6) * 0.08,
      }))
    )
  )
);

function hashIndex(value, modulo) {
  const digest = createHash("sha256").update(String(value)).digest();
  return digest.readUInt32BE(0) % modulo;
}

const CATEGORY_MOTIFS = {
  psychology: ["neural-nodes", "signal-pulse", "orbit-rings", "editorial-frame"],
  motivation: ["rising-bars", "signal-pulse", "diagonal", "route-map"],
  stoicism: ["quote-rule", "editorial-frame", "orbit-rings", "timeline"],
  quotes: ["quote-rule", "editorial-frame", "orbit-rings", "signal-pulse"],
  business: ["rising-bars", "data-grid", "timeline", "editorial-frame"],
  history: ["timeline", "editorial-frame", "route-map", "quote-rule"],
  travel: ["route-map", "orbit-rings", "editorial-frame", "timeline"],
  horror: ["glitch-scan", "signal-pulse", "orbit-rings", "editorial-frame"],
  scifi: ["data-grid", "neural-nodes", "glitch-scan", "orbit-rings"],
  technology: ["data-grid", "neural-nodes", "signal-pulse", "timeline"],
  fantasy: ["orbit-rings", "signal-pulse", "route-map", "editorial-frame"],
  general: MOTIFS,
};

function categoryFamily(value) {
  const key = String(value || "").toLowerCase();
  if (/psych|mind|behav|dark/u.test(key)) return "psychology";
  if (/motivat|success|habit/u.test(key)) return "motivation";
  if (/stoic|philosoph/u.test(key)) return "stoicism";
  if (/quote|poetry|journal/u.test(key)) return "quotes";
  if (/business|startup|finance|market/u.test(key)) return "business";
  if (/history|war|empire|biograph|documentary/u.test(key)) return "history";
  if (/travel|food|culture|luxury|nature|architecture/u.test(key)) return "travel";
  if (/horror|mystery|thriller/u.test(key)) return "horror";
  if (/sci.?fi|science|technology|coding|ai/u.test(key)) return "technology";
  if (/fantasy|character|animation/u.test(key)) return "fantasy";
  return "general";
}

export function selectTypographyMotionElements({
  category = "general",
  narration = "",
  variationSeed = "default",
  sceneIndex = 0,
  count = 4,
} = {}) {
  const family = categoryFamily(category);
  const preferred = CATEGORY_MOTIFS[family] || CATEGORY_MOTIFS.general;
  const tokens = String(narration).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
  const base = hashIndex(`${variationSeed}:${category}:${tokens.join("|")}:${sceneIndex}`, TYPOGRAPHY_MOTION_ELEMENTS.length);
  const selected = [];
  for (let offset = 0; selected.length < Math.max(1, Math.min(8, count)) && offset < TYPOGRAPHY_MOTION_ELEMENTS.length; offset += 1) {
    const element = TYPOGRAPHY_MOTION_ELEMENTS[(base + offset * 37) % TYPOGRAPHY_MOTION_ELEMENTS.length];
    if (preferred.includes(element.motif) && !selected.some((item) => item.id === element.id)) selected.push(element);
  }
  return selected;
}

export function getTypographyMotionElementCount() {
  return TYPOGRAPHY_MOTION_ELEMENTS.length;
}
