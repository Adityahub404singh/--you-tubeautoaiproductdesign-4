import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { buildStockSceneRenderArgs } from "../../../../lib/video-pipeline.mjs";
import { buildCinematicSearchQuery, getCinematicGrade, selectPexelsVideoCandidate } from "../../../../lib/cinematic-footage.mjs";

const execFileAsync = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";

const LOCAL_SCENES = [
  { file: "kage-sanmon-preview.webp", tags: ["temple", "japan", "kyoto", "gate", "shrine"] },
  { file: "kage-moonwater.webp", tags: ["temple", "japan", "kyoto", "garden", "water", "moon"] },
  { file: "kage-lantern-court.webp", tags: ["temple", "japan", "kyoto", "lantern", "garden"] },
  { file: "kage-approach.webp", tags: ["temple", "japan", "kyoto", "shrine", "path"] },
];
const LOCAL_SCENE_DIR = path.resolve("public/landing-pages/secret-pathways-assets/generated");

function tokenize(value) {
  return new Set(String(value || "").toLowerCase().match(/[a-z0-9]+/gu) || []);
}

function findRelevantLocalScene(scene, used) {
  const context = tokenize(`${scene.visualPrompt} ${scene.narration} ${scene.onScreenText}`);
  const candidates = LOCAL_SCENES.map((asset) => ({
    ...asset,
    score: asset.tags.reduce((sum, tag) => sum + (context.has(tag) ? 1 : 0), 0),
    path: path.join(LOCAL_SCENE_DIR, asset.file),
  })).filter((asset) => asset.score > 0 && !used.has(asset.file) && existsSync(asset.path));
  candidates.sort((left, right) => right.score - left.score || left.file.localeCompare(right.file));
  return candidates[0] || null;
}

function escapeXml(value) {
  return String(value || "").replace(/[&<>"']/gu, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);
}

function proceduralSceneSvg(scene, sceneIndex, width, height) {
  const context = `${scene.visualPrompt || ""} ${scene.narration || ""} ${scene.onScreenText || ""}`.toLowerCase();
  const architecture = /temple|architecture|history|building|city|business|office|street|founder|startup/u.test(context);
  const nature = /forest|mountain|river|water|nature|travel|garden|sea|coast/u.test(context);
  const variation = Number.parseInt(String(scene.styleSeed || "").slice(0, 6), 16) || sceneIndex * 97;
  const suppliedPalette = Array.isArray(scene.stylePalette) ? scene.stylePalette : [];
  const palette = suppliedPalette.length >= 2
    ? [suppliedPalette[0], suppliedPalette[1], suppliedPalette[2] || suppliedPalette[1], "#0c111c"]
    : variation % 3 === 0
      ? ["#10192a", "#3c536d", "#e0a46b", "#0c111c"]
      : variation % 3 === 1
        ? ["#121b2f", "#59616f", "#f0ba79", "#11141b"]
        : ["#101c28", "#46616a", "#d98b67", "#0c1219"];
  const skyline = architecture
    ? `<g fill="#111923" opacity=".97"><path d="M0 1310h120v-130h95v130h70v-230h155v230h85v-160h115v160h100v-290h155v290h90v-200h140v200h95v-360h135v360h105v-180h110v180h130v824H0z"/><path d="M170 1180l160-95 170 95v32H170zm650-5l150-95 158 95v30H820z" fill="#202a36"/></g>`
    : `<g fill="#111923"><path d="M0 1230Q260 1090 500 1200T1080 1150t840 40v944H0z"/><path d="M0 1450Q340 1280 680 1420t610-45 630 35v929H0z" fill="#18251f"/></g>`;
  const feature = architecture
    ? `<g fill="#171d27"><path d="M520 1280l420-205 420 205v55H520z"/><path d="M610 1335h660v470H610z"/><path d="M490 1320h720v60H490z" fill="#27313b"/><path d="M670 1430h90v175h-90zm190 0h90v175h-90zm190 0h90v175h-90z" fill="#e9a66e" opacity=".85"/><path d="M820 1600h150v205H820z" fill="#10151d"/></g>`
    : `<path d="M0 1740Q360 1480 700 1670t620-20 600-40v444H0z" fill="#11191d"/><path d="M370 2130Q850 1680 1030 1410q220 410 620 720z" fill="#d29361" opacity=".3"/>`;
  const family = /psych|mind|brain|behavio/u.test(context) ? "psychology"
    : /business|startup|market|founder|finance|customer/u.test(context) ? "business"
      : /history|empire|war|historical|archive|timeline/u.test(context) ? "history"
        : /travel|culture|journey|destination|landscape|route/u.test(context) ? "travel"
          : /horror|fear|mystery|creepy|shadow|haunted/u.test(context) ? "horror"
            : /technology|science|robot|artificial intelligence|software|data|ai/u.test(context) ? "technology"
              : /motivation|habit|discipline|goal|progress/u.test(context) ? "motivation"
                : /stoic|philosophy|wisdom|quote/u.test(context) ? "stoicism" : "general";
  const categoryArt = {
    psychology: `<g opacity=".82" fill="none" stroke="${palette[2]}" stroke-width="12"><circle cx="${Math.round(width*.5)}" cy="${Math.round(height*.42)}" r="${Math.round(width*.16)}"/><circle cx="${Math.round(width*.5)}" cy="${Math.round(height*.42)}" r="${Math.round(width*.105)}"/><path d="M${Math.round(width*.26)} ${Math.round(height*.62)}Q${Math.round(width*.5)} ${Math.round(height*.49)} ${Math.round(width*.74)} ${Math.round(height*.62)}"/><path d="M${Math.round(width*.34)} ${Math.round(height*.28)}L${Math.round(width*.5)} ${Math.round(height*.17)}L${Math.round(width*.66)} ${Math.round(height*.28)}"/></g><g fill="${palette[2]}">${Array.from({length:7},(_,i)=>`<circle cx="${Math.round(width*(.28+i*.073))}" cy="${Math.round(height*(.61+(i%2)*.055))}" r="13"/>`).join("")}</g>`,
    business: `<g opacity=".82"><rect x="${Math.round(width*.18)}" y="${Math.round(height*.44)}" width="${Math.round(width*.64)}" height="${Math.round(height*.2)}" rx="24" fill="#101a28" stroke="${palette[2]}" stroke-width="10"/><path d="M${Math.round(width*.27)} ${Math.round(height*.58)}v-${Math.round(height*.05)}h${Math.round(width*.09)}v${Math.round(height*.05)}m${Math.round(width*.15)} 0v-${Math.round(height*.09)}h${Math.round(width*.09)}v${Math.round(height*.09)}m${Math.round(width*.15)} 0v-${Math.round(height*.13)}h${Math.round(width*.09)}v${Math.round(height*.13)}" fill="none" stroke="${palette[2]}" stroke-width="18"/><path d="M${Math.round(width*.25)} ${Math.round(height*.4)}l${Math.round(width*.5)} 0" stroke="${palette[2]}" stroke-width="8"/></g>`,
    history: `<g opacity=".78" fill="none" stroke="${palette[2]}" stroke-width="12"><path d="M${Math.round(width*.18)} ${Math.round(height*.58)}H${Math.round(width*.82)}"/><path d="M${Math.round(width*.28)} ${Math.round(height*.58)}V${Math.round(height*.38)}l${Math.round(width*.22)}-${Math.round(height*.13)}l${Math.round(width*.22)} ${Math.round(height*.13)}v${Math.round(height*.2)}"/><path d="M${Math.round(width*.34)} ${Math.round(height*.58)}v-${Math.round(height*.12)}m${Math.round(width*.16)} ${Math.round(height*.12)}v-${Math.round(height*.12)}m${Math.round(width*.16)} ${Math.round(height*.12)}v-${Math.round(height*.12)}"/></g><g fill="${palette[2]}"><circle cx="${Math.round(width*.2)}" cy="${Math.round(height*.58)}" r="18"/><circle cx="${Math.round(width*.8)}" cy="${Math.round(height*.58)}" r="18"/></g>`,
    travel: `<g opacity=".82" fill="none" stroke="${palette[2]}" stroke-width="14"><path d="M${Math.round(width*.16)} ${Math.round(height*.61)}Q${Math.round(width*.34)} ${Math.round(height*.35)} ${Math.round(width*.49)} ${Math.round(height*.52)}T${Math.round(width*.82)} ${Math.round(height*.34)}" stroke-dasharray="24 18"/><circle cx="${Math.round(width*.16)}" cy="${Math.round(height*.61)}" r="28"/><circle cx="${Math.round(width*.82)}" cy="${Math.round(height*.34)}" r="28"/></g><path d="M${Math.round(width*.5)} ${Math.round(height*.25)}l${Math.round(width*.12)} ${Math.round(height*.18)}l-${Math.round(width*.12)} ${Math.round(height*.18)}l-${Math.round(width*.12)}-${Math.round(height*.18)}z" fill="${palette[2]}" opacity=".35"/>`,
    horror: `<g opacity=".84"><circle cx="${Math.round(width*.72)}" cy="${Math.round(height*.28)}" r="${Math.round(width*.12)}" fill="${palette[2]}" opacity=".52"/><path d="M${Math.round(width*.25)} ${Math.round(height*.72)}V${Math.round(height*.36)}Q${Math.round(width*.5)} ${Math.round(height*.18)} ${Math.round(width*.75)} ${Math.round(height*.36)}V${Math.round(height*.72)}z" fill="#07090f" stroke="${palette[2]}" stroke-width="12"/><rect x="${Math.round(width*.46)}" y="${Math.round(height*.48)}" width="${Math.round(width*.08)}" height="${Math.round(height*.24)}" fill="${palette[2]}" opacity=".5"/></g>`,
    technology: `<g opacity=".82" fill="none" stroke="${palette[2]}" stroke-width="10"><rect x="${Math.round(width*.25)}" y="${Math.round(height*.32)}" width="${Math.round(width*.5)}" height="${Math.round(height*.32)}" rx="26"/><path d="M${Math.round(width*.5)} ${Math.round(height*.32)}V${Math.round(height*.19)}m-${Math.round(width*.12)} 0h${Math.round(width*.24)}M${Math.round(width*.25)} ${Math.round(height*.48)}H${Math.round(width*.12)}m${Math.round(width*.63)} 0h${Math.round(width*.13)}M${Math.round(width*.5)} ${Math.round(height*.64)}v${Math.round(height*.12)}"/><circle cx="${Math.round(width*.5)}" cy="${Math.round(height*.48)}" r="46"/></g>`,
    motivation: `<g opacity=".82" fill="none" stroke="${palette[2]}" stroke-width="18"><path d="M${Math.round(width*.2)} ${Math.round(height*.7)}h${Math.round(width*.16)}v-${Math.round(height*.09)}h${Math.round(width*.16)}v-${Math.round(height*.1)}h${Math.round(width*.16)}v-${Math.round(height*.13)}h${Math.round(width*.16)}"/><path d="M${Math.round(width*.22)} ${Math.round(height*.34)}l${Math.round(width*.2)}-${Math.round(height*.12)}l${Math.round(width*.18)} ${Math.round(height*.08)}l${Math.round(width*.22)}-${Math.round(height*.2)}"/></g>`,
    stoicism: `<g opacity=".82" fill="none" stroke="${palette[2]}" stroke-width="14"><path d="M${Math.round(width*.22)} ${Math.round(height*.68)}h${Math.round(width*.56)}M${Math.round(width*.28)} ${Math.round(height*.68)}V${Math.round(height*.37)}l${Math.round(width*.08)}-${Math.round(height*.12)}l${Math.round(width*.08)} ${Math.round(height*.12)}v${Math.round(height*.31)}m${Math.round(width*.12)} 0V${Math.round(height*.37)}l${Math.round(width*.08)}-${Math.round(height*.12)}l${Math.round(width*.08)} ${Math.round(height*.12)}v${Math.round(height*.31)}"/></g>`,
    general: `<g opacity=".7" fill="none" stroke="${palette[2]}" stroke-width="10"><circle cx="${Math.round(width*.5)}" cy="${Math.round(height*.47)}" r="${Math.round(width*.17)}"/><path d="M${Math.round(width*.18)} ${Math.round(height*.47)}H${Math.round(width*.82)}M${Math.round(width*.5)} ${Math.round(height*.2)}V${Math.round(height*.74)}"/></g>`,
  }[family];
  const stars = Array.from({ length: 58 }, (_, index) => {
    const x = (index * 197 + sceneIndex * 83) % width;
    const y = (index * 113 + 71) % 900;
    const radius = index % 9 === 0 ? 3 : 1.4;
    return `<circle cx="${x}" cy="${y}" r="${radius}" fill="#fff3d8" opacity="${index % 5 === 0 ? ".75" : ".34"}"/>`;
  }).join("");
  const title = escapeXml(String(scene.onScreenText || scene.visualPrompt || "").slice(0, 72));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${palette[0]}"/><stop offset=".62" stop-color="${palette[1]}"/><stop offset="1" stop-color="${palette[2]}"/></linearGradient><radialGradient id="sun"><stop stop-color="#ffd79b" stop-opacity=".9"/><stop offset=".4" stop-color="${palette[2]}" stop-opacity=".55"/><stop offset="1" stop-color="${palette[2]}" stop-opacity="0"/></radialGradient><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#07101b" stop-opacity="0"/><stop offset="1" stop-color="#07101b" stop-opacity=".76"/></linearGradient><filter id="blur"><feGaussianBlur stdDeviation="24"/></filter></defs><rect width="100%" height="100%" fill="url(#sky)"/><circle cx="${Math.round(width * (.35 + (sceneIndex % 3) * .15))}" cy="590" r="370" fill="url(#sun)" filter="url(#blur)"/><circle cx="${Math.round(width * (.35 + (sceneIndex % 3) * .15))}" cy="590" r="128" fill="#f2c18b" opacity=".72"/>${stars}${categoryArt}<path d="M0 1200Q220 970 470 1190t530-90 470 85 450-120v540H0z" fill="#26303a" opacity=".75"/><path d="M0 1370Q260 1130 530 1370t550-80 510 90 430-100v580H0z" fill="#18232d"/>${skyline}${feature}<rect y="880" width="100%" height="1254" fill="url(#shade)"/><path d="M80 2140L300 1870h900l230 270" fill="none" stroke="${palette[2]}" stroke-opacity=".18" stroke-width="8"/><text x="90" y="1930" fill="#fff" fill-opacity=".2" font-family="serif" font-size="36" letter-spacing="10">${title}</text></svg>`;
}

function assTime(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  return `0:${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(Math.floor(safe % 60)).padStart(2, "0")}.${String(Math.floor((safe % 1) * 100)).padStart(2, "0")}`;
}

async function appendSceneTitles(subtitlePath, scenes, width) {
  if (!subtitlePath || !existsSync(subtitlePath)) return;
  const cues = scenes.map((scene) => {
    const title = String(scene.onScreenText || scene.visualPrompt || "").replace(/[{}\\\r\n]/gu, " ").slice(0, 52).trim();
    if (!title) return "";
    return `Dialogue: 2,${assTime(scene.startSeconds)},${assTime(Math.min(scene.endSeconds, scene.startSeconds + 2.7))},Main,,44,44,0,,{\\an8\\pos(${Math.round(width / 2)},205)\\fad(220,320)\\fs54\\bord3\\shad2}\\h${title}`;
  }).filter(Boolean);
  if (cues.length) await writeFile(subtitlePath, `${await readFile(subtitlePath, "utf8")}\n${cues.join("\n")}\n`, "utf8");
}

async function downloadPexelsFile(url, destination) {
  const response = await fetch(url, { signal: AbortSignal.timeout(18000), redirect: "follow" });
  if (!response.ok) return false;
  const contentType = String(response.headers.get("content-type") || "").toLowerCase();
  const declaredSize = Number(response.headers.get("content-length") || 0);
  if (contentType && !contentType.includes("video") && !contentType.includes("octet-stream")) return false;
  if (declaredSize > 110 * 1024 * 1024) return false;
  const chunks = [];
  let totalBytes = 0;
  if (!response.body) return false;
  for await (const chunk of response.body) {
    const part = Buffer.from(chunk);
    totalBytes += part.length;
    if (totalBytes > 110 * 1024 * 1024) return false;
    chunks.push(part);
  }
  if (totalBytes < 100000) return false;
  await writeFile(destination, Buffer.concat(chunks, totalBytes));
  return true;
}

async function findPexelsFootage(sceneTimeline, width, height, clipDir, videoId, profile, faceless = false) {
  const pexelsKey = process.env.PEXELS_API_KEY;
  const pixabayKey = process.env.PIXABAY_API_KEY;
  if (!pexelsKey && !pixabayKey) return { complete: false, reason: "PEXELS_API_KEY or PIXABAY_API_KEY is not configured", clips: [], provenance: [] };
  const usedIds = new Set();
  const clips = [];
  const provenance = [];
  const orientation = width > height ? "landscape" : height > width ? "portrait" : "square";

  for (let index = 0; index < sceneTimeline.length; index += 1) {
    const scene = sceneTimeline[index];
    const query = `${buildCinematicSearchQuery(scene, profile)}${faceless ? " empty environment no people no faces" : ""}`.slice(0, 160);
    let selected = null;
    let provider = null;
    try {
      if (pexelsKey) {
        const params = new URLSearchParams({ query, per_page: "15", orientation, size: "medium" });
        const response = await fetch(`https://api.pexels.com/videos/search?${params.toString()}`, {
          headers: { Authorization: pexelsKey },
          signal: AbortSignal.timeout(12000),
        });
        if (response.ok) {
          const payload = await response.json();
          selected = selectPexelsVideoCandidate(payload.videos, { width, height, usedIds, preferredDuration: scene.durationSeconds });
          if (selected) provider = "Pexels";
        }
      }
      if (!selected && pixabayKey) {
        const params = new URLSearchParams({ key: pixabayKey, q: query, per_page: "12", safesearch: "true" });
        const response = await fetch(`https://pixabay.com/api/videos/?${params.toString()}`, { signal: AbortSignal.timeout(12000) });
        if (response.ok) {
          const payload = await response.json();
          const videos = (payload.hits || []).map((hit) => ({
            id: hit.id,
            duration: hit.duration,
            url: hit.pageURL,
            user: { name: hit.user, url: hit.user_id ? `https://pixabay.com/users/${hit.user}-${hit.user_id}/` : null },
            video_files: Object.values(hit.videos || {}).map((file) => ({ link: file.url, width: file.width, height: file.height, quality: file.size === "large" ? "hd" : "sd", file_type: "video/mp4" })),
          }));
          selected = selectPexelsVideoCandidate(videos, { width, height, usedIds, preferredDuration: scene.durationSeconds });
          if (selected) provider = "Pixabay";
        }
      }
      if (!selected) return { complete: false, reason: `No unique suitable stock clip for scene ${index + 1}`, clips: [], provenance: [] };

      const clipPath = path.join(clipDir, `${videoId}_${provider.toLowerCase()}_scene${index}.mp4`);
      const downloaded = await downloadPexelsFile(selected.file.link, clipPath);
      if (!downloaded) return { complete: false, reason: `Stock clip download failed for scene ${index + 1}`, clips: [], provenance: [] };
      usedIds.add(String(selected.video.id));
      clips.push({ path: clipPath, duration: Number(selected.video.duration) || 0, sceneIndex: scene.sceneIndex });
      provenance.push({
        sceneIndex: index,
        assetId: String(selected.video.id),
        provider,
        kind: "licensed-stock-video",
        sourceUrl: selected.video.url || selected.file.link,
        photographer: selected.video.user?.name || null,
        photographerUrl: selected.video.user?.url || null,
        license: provider === "Pexels" ? "Pexels License" : "Pixabay Content License",
        licenseUrl: provider === "Pexels" ? "https://www.pexels.com/license/" : "https://pixabay.com/service/license-summary/",
        commercialUse: true,
        attributionRequired: false,
        query,
        downloadedAt: new Date().toISOString(),
      });
    } catch (error) {
      const code = error && typeof error === "object" && typeof error.name === "string" ? error.name : "search_failed";
      console.warn("Cinematic stock footage unavailable", { scene: index + 1, code });
      return { complete: false, reason: `Stock footage unavailable for scene ${index + 1}`, clips: [], provenance: [] };
    }
  }
  return { complete: clips.length === sceneTimeline.length, reason: null, clips, provenance };
}

function addFadeFilters(args, durationSeconds) {
  const filterIndex = args.indexOf("-filter_complex");
  if (filterIndex >= 0 && args[filterIndex + 1]) {
    const fadeOutStart = Math.max(0, Number(durationSeconds) - 0.85).toFixed(3);
    args[filterIndex + 1] = args[filterIndex + 1].replace(/\[vout\]$/u, `[vbase];[vbase]fade=t=in:st=0:d=0.7:color=0x101827,fade=t=out:st=${fadeOutStart}:d=0.85:color=0x101827[vout]`);
  }
  return args;
}

export async function renderCinematicVideo({ title, sceneTimeline, audioPath, outputPath, workDir, videoId, width = 1080, height = 1920, durationSeconds, frameRate = 30, subtitlePath, accent = "#D6A46C", profile = {}, faceless = false }) {
  if (!Array.isArray(sceneTimeline) || sceneTimeline.length < 3 || !existsSync(audioPath)) {
    return { success: false, errorCategory: "cinematic_inputs_invalid", message: "Cinematic rendering requires narration audio and at least three planned scenes." };
  }
  const tempDir = path.join(workDir, "temp");
  const aiDir = path.join(workDir, "ai_bg");
  const clipDir = path.join(workDir, "clips");
  for (const directory of [tempDir, aiDir, clipDir]) await mkdir(directory, { recursive: true });
  await appendSceneTitles(subtitlePath, sceneTimeline, width);
  const fps = [24, 25, 30, 60].includes(Number(frameRate)) ? Number(frameRate) : 30;
  const accentHex = String(accent).replace(/^#/u, "").slice(0, 6) || "D6A46C";
  const cinematicProfile = {
    ...profile,
    transitionProfile: "dissolve",
    cinematicGrade: getCinematicGrade(profile),
  };

  // Cinematic mode is footage-first: every narration scene must receive a distinct,
  // topic-searched stock clip before the local illustrative fallback is considered.
  const footage = await findPexelsFootage(sceneTimeline, width, height, clipDir, videoId, profile, faceless);
  if (footage.complete) {
    const args = buildStockSceneRenderArgs({
      clips: footage.clips, sceneTimeline, audioPath, width, height, subtitlePath,
      durationSeconds, accent: `0x${accentHex}`, frameRate: fps, profile: cinematicProfile,
    });
    if (args) {
      addFadeFilters(args, durationSeconds).push(outputPath);
      try {
        await execFileAsync(FFMPEG, args, { timeout: 360000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
        if (existsSync(outputPath)) {
          return { success: true, provider: [...new Set(footage.provenance.map((item) => item.provider))].length === 1 ? `${footage.provenance[0].provider.toLowerCase()}-cinematic-stock` : "mixed-cinematic-stock", sceneCount: footage.clips.length, assetProvenance: footage.provenance, fallback: false, visualSource: "unique licensed stock video per narration scene" };
        }
      } catch (error) {
        const cause = error && typeof error === "object" && typeof error.code === "string" ? error.code : "ffmpeg_cinematic_stock_failed";
        console.warn("Pexels cinematic assembly failed; using disclosed local fallback", { cause });
      }
    }
  }

  // No key/provider failure: preserve a usable output, but label it as a procedural
  // illustration fallback rather than pretending it is real cinematic footage.
  const usedAssets = new Set();
  const clips = [];
  const assetProvenance = [];
  for (let index = 0; index < sceneTimeline.length; index += 1) {
    const scene = sceneTimeline[index];
    const localAsset = findRelevantLocalScene(scene, usedAssets);
    let imagePath;
    let sourceProvenance;
    if (localAsset) {
      imagePath = localAsset.path;
      usedAssets.add(localAsset.file);
      sourceProvenance = { provider: "bundled-project-art", model: null, kind: "user-upload", license: "Existing local project artwork; license metadata is unavailable.", source: `/${path.relative(process.cwd(), localAsset.path).replace(/\\/gu, "/")}` };
    } else {
      imagePath = path.join(aiDir, `${videoId}_scene${index}.png`);
      const svg = proceduralSceneSvg(scene, index, width, height);
      await sharp(Buffer.from(svg)).png().toFile(imagePath);
      sourceProvenance = { provider: "local-cinematic-illustrator", model: null, kind: "procedural", license: "Original vector artwork rasterized locally; no external asset used." };
    }
    const frames = Math.max(1, Math.round(Number(scene.durationSeconds) * fps));
    const clipPath = path.join(clipDir, `${videoId}_fallback_scene${index}.mp4`);
    const panDirection = index % 2 === 0 ? "+26*sin(on/115)" : "-26*sin(on/115)";
    const filterGraph = [
      `[0:v]split=2[backgroundSource][foregroundSource]`,
      `[backgroundSource]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},boxblur=32:14:20,eq=brightness=-0.22:saturation=0.72[background]`,
      `[foregroundSource]scale=${width}:${height}:force_original_aspect_ratio=decrease[foreground]`,
      `[background][foreground]overlay=(W-w)/2:(H-h)/2[composite]`,
      `[composite]zoompan=z='min(zoom+0.00055,1.12)':x='iw/2-(iw/zoom/2)${panDirection}':y='ih/2-(ih/zoom/2)':d=1:s=${width}x${height}:fps=${fps},eq=contrast=1.10:saturation=1.02:gamma=0.98,vignette=PI/5,drawbox=x=0:y=0:w=iw:h=5:color=${accentHex}@0.64:t=fill,format=yuv420p[vout]`,
    ].join(";");
    await execFileAsync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-loop", "1", "-i", imagePath, "-filter_complex", filterGraph, "-map", "[vout]", "-frames:v", String(frames), "-r", String(fps), "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", clipPath], { timeout: 120000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
    if (!existsSync(clipPath)) return { success: false, errorCategory: "cinematic_scene_missing", message: `Cinematic fallback scene ${index + 1} did not render.` };
    clips.push({ sceneIndex: scene.sceneIndex, path: clipPath, duration: Number(scene.durationSeconds) });
    assetProvenance.push({ sceneIndex: index, assetId: `${videoId}_scene${index}`, createdAt: new Date().toISOString(), ...sourceProvenance, camera: index % 2 === 0 ? "slow push with lateral drift" : "slow pull with lateral drift" });
  }
  const args = buildStockSceneRenderArgs({ clips, sceneTimeline, audioPath, width, height, subtitlePath, durationSeconds, accent: `0x${accentHex}`, frameRate: fps, profile: cinematicProfile });
  if (!args) return { success: false, errorCategory: "cinematic_transition_plan_invalid", message: "Cinematic scene transitions could not be assembled." };
  addFadeFilters(args, durationSeconds).push(outputPath);
  try {
    await execFileAsync(FFMPEG, args, { timeout: 300000, windowsHide: true, maxBuffer: 8 *  1024 * 1024 });
  } catch (error) {
    const cause = error && typeof error === "object" && typeof error.code === "string" ? error.code : "ffmpeg_cinematic_failed";
    return { success: false, errorCategory: "cinematic_render_failed", cause, message: "Local cinematic scene assembly failed." };
  }
  return existsSync(outputPath)
    ? { success: true, provider: "cinematic-procedural-fallback", sceneCount: clips.length, assetProvenance, fallback: true, fallbackReason: footage.reason || "Pexels footage unavailable" }
    : { success: false, errorCategory: "cinematic_output_missing", message: "FFmpeg did not create the cinematic MP4." };
}
