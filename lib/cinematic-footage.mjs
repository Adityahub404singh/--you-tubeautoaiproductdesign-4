const STOP_WORDS = new Set([
  "about", "after", "against", "along", "among", "around", "because", "before", "behind", "being", "between", "could", "during", "every", "from", "have", "into", "over", "scene", "show", "that", "their", "there", "these", "this", "through", "under", "using", "with", "within", "without", "visual", "video", "cinematic", "shot", "footage", "realistic", "dramatic", "beautiful", "high", "quality",
]);

export function buildCinematicSearchQuery(scene = {}, profile = {}) {
  const source = `${scene.visualPrompt || scene.visualDirection || ""} ${scene.narration || ""} ${scene.onScreenText || ""} ${profile.label || ""}`;
  const tokens = source
    .normalize("NFKC")
    .replace(/https?:\/\/\S+/giu, " ")
    .match(/[\p{L}\p{N}][\p{L}\p{N}'-]{2,}/gu) || [];
  const unique = [];
  const seen = new Set();
  for (const token of tokens) {
    const key = token.toLowerCase();
    if (STOP_WORDS.has(key) || seen.has(key)) continue;
    seen.add(key);
    unique.push(token);
    if (unique.length >= 9) break;
  }
  return unique.join(" ").slice(0, 160) || "cinematic documentary b roll";
}

function fileScore(file, targetRatio) {
  if (!file?.link || !/video\/mp4|\.mp4(?:\?|$)/iu.test(`${file.file_type || "video/mp4"} ${file.link}`)) return -Infinity;
  const width = Number(file.width) || 0;
  const height = Number(file.height) || 0;
  if (width < 480 || height < 360) return -Infinity;
  const ratio = width / height;
  const ratioPenalty = Math.abs(Math.log(Math.max(0.01, ratio / targetRatio)));
  const quality = Math.min(width * height, 1920 * 1920) / (1920 * 1920);
  const qualityPenalty = width > 2560 || height > 2560 ? 0.25 : 0;
  const hdBonus = String(file.quality || "").toLowerCase() === "hd" ? 0.12 : 0;
  return quality * 0.7 + hdBonus - ratioPenalty * 0.9 - qualityPenalty;
}

export function selectPexelsVideoCandidate(videos, options = {}) {
  const targetRatio = Number(options.width) > 0 && Number(options.height) > 0
    ? Number(options.width) / Number(options.height)
    : 9 / 16;
  const usedIds = options.usedIds instanceof Set ? options.usedIds : new Set();
  const candidates = [];
  for (const video of Array.isArray(videos) ? videos : []) {
    const id = String(video?.id ?? "");
    if (!id || usedIds.has(id)) continue;
    const files = (Array.isArray(video.video_files) ? video.video_files : [])
      .map((file) => ({ file, score: fileScore(file, targetRatio) }))
      .filter((item) => Number.isFinite(item.score))
      .sort((a, b) => b.score - a.score);
    if (!files.length) continue;
    const duration = Number(video.duration) || 0;
    const preferredDuration = Number(options.preferredDuration) || 6;
    const durationPenalty = duration > 0 ? Math.min(0.18, Math.abs(duration - preferredDuration) / Math.max(preferredDuration, 1) * 0.04) : 0.08;
    candidates.push({ video, file: files[0].file, score: files[0].score - durationPenalty });
  }
  candidates.sort((a, b) => b.score - a.score || String(a.video.id).localeCompare(String(b.video.id)));
  return candidates[0] || null;
}

export function getCinematicGrade(profile = {}) {
  const key = `${profile.id || ""} ${profile.categoryId || ""} ${profile.label || ""}`.toLowerCase();
  if (/horror|dark|thriller|mystery/.test(key)) return { contrast: 1.16, saturation: 0.88, gamma: 0.96, brightness: -0.015, vignette: 0.28 };
  if (/luxury|premium|cars|product/.test(key)) return { contrast: 1.12, saturation: 1.12, gamma: 1.0, brightness: 0.005, vignette: 0.16 };
  if (/travel|nature|landscape|food/.test(key)) return { contrast: 1.08, saturation: 1.18, gamma: 1.02, brightness: 0.015, vignette: 0.1 };
  if (/history|historical|documentary|business-document/.test(key)) return { contrast: 1.13, saturation: 0.92, gamma: 0.98, brightness: -0.005, vignette: 0.2 };
  if (/motivation|emotional|storytelling/.test(key)) return { contrast: 1.1, saturation: 1.14, gamma: 1.01, brightness: 0.01, vignette: 0.14 };
  return { contrast: 1.09, saturation: 1.08, gamma: 1.0, brightness: 0, vignette: 0.16 };
}
