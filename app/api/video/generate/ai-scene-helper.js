import { execFile } from "child_process";
import { promisify } from "util";
import { existsSync, statSync } from "fs";
import { mkdir, readFile, writeFile } from "fs/promises";
import { createHash } from "crypto";
import path from "path";
import sharp from "sharp";
import { assFilterArg } from "../../../../lib/caption-ass.mjs";

const execFileAsync = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const POLLINATIONS_ENABLED = process.env.POLLINATIONS_ENABLED === "true";

async function generateSceneImage(prompt, destPath, W, H) {
  if (!POLLINATIONS_ENABLED) return { success: false, errorCategory: "pollinations_disabled", retryable: false, message: "Pollinations is disabled; continuing with stock or local typography." };
  const cacheDir = path.join(process.cwd(), "public", "demo-cache", "pollinations");
  const cacheKey = createHash("sha256").update(`${prompt}|${W}x${H}`).digest("hex");
  const cachePath = path.join(cacheDir, `${cacheKey}.jpg`);
  try {
    await mkdir(cacheDir, { recursive: true });
    let image;
    const fromCache = existsSync(cachePath) && statSync(cachePath).size > 5000;
    if (fromCache) {
      image = await readFile(cachePath);
    } else {
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${W}&height=${H}&nologo=true`;
      let lastError;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await fetch(url, { signal: AbortSignal.timeout(process.env.DEMO_MODE === "true" ? 12000 : 25000) });
          if (!response.ok) throw Object.assign(new Error("Image provider returned a non-success response."), { code: response.status === 429 ? "rate_limited" : `http_${response.status}` });
          const buffer = Buffer.from(await response.arrayBuffer());
          if (buffer.length < 5000) throw Object.assign(new Error("Image provider returned an invalid image."), { code: "invalid_output" });
          image = await sharp(buffer).resize(W, H, { fit: "cover" }).jpeg({ quality: 90 }).toBuffer();
          await writeFile(cachePath, image, { flag: "wx" }).catch((error) => { if (error.code !== "EEXIST") throw error; });
          break;
        } catch (error) { lastError = error; if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 700)); }
      }
      if (!image) throw lastError || new Error("Image generation unavailable.");
    }
    await writeFile(destPath, image, { flag: "wx" });
    return { success: true, provider: "pollinations-anonymous-free-path", model: "anonymous-default", kind: fromCache ? "cached" : "ai-generated", license: "Pollinations service terms; verify before commercial use", cached: fromCache };
  } catch {
    // Provider errors are intentionally hidden from users; caller records a local fallback.
  }
  return { success: false, provider: "local-typography-fallback", kind: "procedural", errorCategory: "free_image_unavailable", retryable: false, message: "Pollinations did not return an image; the local typography fallback will be used." };
}

export async function renderAISceneVideo(hindiScript, title, catKey, W, H, duration, mixedPath, outputPath, conf, storageDir, videoId, plannedScenes = [], onProgress = () => {}, options = {}) {
  try {
    console.log(`AI Multi-Scene Render starting for [${videoId}]...`);

    const suppliedPlan = Array.isArray(plannedScenes) ? plannedScenes : [];
    const validPlan = suppliedPlan.filter((scene) =>
      scene && typeof scene.narration === "string" && scene.narration.trim() &&
      typeof (scene.visualPrompt || scene.visualDirection) === "string" && (scene.visualPrompt || scene.visualDirection).trim()
    ).slice(0, 20);
    if (validPlan.length !== suppliedPlan.length || validPlan.length < 2) {
      return { success: false, error: { category: "invalid_scene_plan", retryable: false, message: "The Gen-AI scene plan is incomplete." } };
    }
    const scenes = validPlan.map((scene) => ({ narration: scene.narration.trim(), visualDirection: (scene.visualPrompt || scene.visualDirection).trim(), durationSeconds: Number(scene.durationSeconds) }));
    const totalWords = scenes.reduce((sum, scene) => sum + scene.narration.split(/\s+/).length, 0) || scenes.length;

    const queries = (conf.queries && conf.queries.length) ? conf.queries : ["cinematic scene ultra detailed"];
    const stylePrefix = `${catKey} theme, cinematic lighting, coherent art direction, no text, no watermark${options.faceless ? ", no humans, no people, no faces, empty environments only" : ""}`;

    const aiDir = path.join(storageDir, "ai_bg");
    const imagePaths = scenes.map((_, i) => path.join(aiDir, `${videoId}_scene${i}.jpg`));
    await mkdir(aiDir, { recursive: true });

    const results = [];
    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const sceneWords = scene.narration.split(/\s+/).length || 1;
      const sceneDuration = Number.isFinite(scene.durationSeconds) && scene.durationSeconds > 0
        ? scene.durationSeconds
        : duration * sceneWords / totalWords;
      const q = queries[i % queries.length];
      const prompt = `Video topic: ${title}. Scene visual direction: ${scene.visualDirection}. Narration context: ${scene.narration.slice(0, 280)}. Supporting category mood: ${q}. ${stylePrefix}`;
      const ok = await generateSceneImage(prompt, imagePaths[i], W, H);
      results.push(ok);
      scenes[i].durationSeconds = sceneDuration;
      onProgress({ stage: "visuals", status: "running", completed: i + 1, total: scenes.length });
    }

    const validImages = imagePaths.filter((p, i) => results[i]?.success && existsSync(p));
    if (validImages.length !== scenes.length) {
      const failedScenes = results.map((result, index) => result?.success ? null : ({ scene: index + 1, category: result?.errorCategory || "provider_failure", retryable: result?.retryable === true })).filter(Boolean);
      const categories = [...new Set(failedScenes.map((item) => item.category))];
      console.warn(`AI Scene: ${validImages.length}/${scenes.length} images generated; refusing an incomplete scene sequence.`, { categories });
      return { success: false, error: { category: categories.includes("insufficient_balance") ? "insufficient_balance" : categories[0] || "provider_failure", retryable: failedScenes.some((item) => item.retryable), message: `Gen-AI produced ${validImages.length} of ${scenes.length} required scene images. No incomplete video was rendered.` }, failedScenes };
    }
    onProgress({ stage: "visuals", status: "complete", completed: scenes.length, total: scenes.length });
    const imageHashes = await Promise.all(validImages.map(async (imagePath) =>
      createHash("sha256").update(await readFile(imagePath)).digest("hex")
    ));
    if (new Set(imageHashes).size !== imageHashes.length) {
      console.log("AI Scene: duplicate scene images detected; refusing repeated visuals.");
      return { success: false, error: { category: "duplicate_output", retryable: false, message: "The image provider returned duplicate scene visuals; no video was rendered." } };
    }

    onProgress({ stage: "render", status: "running" });

    const frameRate = [24, 30, 60].includes(Number(options.frameRate)) ? Number(options.frameRate) : 30;
    const zoomVariants = [
      "zoompan=z='min(zoom+0.0015,1.15)':d={D}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'",
      "zoompan=z='if(lte(zoom,1.001),1.15,max(1.001,zoom-0.0015))':d={D}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'",
      "zoompan=z='min(zoom+0.001,1.1)':d={D}:x='iw/2-(iw/zoom/2)+40*sin(t/3)':y='ih/2-(ih/zoom/2)'",
    ];

    const clipPaths = [];
    for (let i = 0; i < validImages.length; i++) {
      const framesD = Math.max(1, Math.round(scenes[i].durationSeconds * frameRate));
      const variant = zoomVariants[i % zoomVariants.length].replace("{D}", framesD);
      const clipOut = path.join(storageDir, "temp", `${videoId}_aiscene${i}.mp4`);
      const vf = `${variant},scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${frameRate}`;
      try {
        await execFileAsync(FFMPEG, ["-y", "-loop", "1", "-i", validImages[i], "-t", String(scenes[i].durationSeconds), "-vf", vf, "-r", String(frameRate), "-c:v", "libx264", "-preset", "ultrafast", "-crf", "24", "-pix_fmt", "yuv420p", clipOut], { timeout: 120000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
        if (existsSync(clipOut) && statSync(clipOut).size > 10000) clipPaths.push(clipOut);
      } catch (e) {
        const code = e && typeof e === "object" && typeof e.code === "string" ? e.code : "ffmpeg_failed";
        console.warn(`Scene clip ${i + 1} render failed.`, { code });
      }
    }

    if (clipPaths.length !== scenes.length) {
      console.log(`AI Scene: ${clipPaths.length}/${scenes.length} scene clips rendered; refusing an incomplete scene sequence.`);
      return { success: false, error: { category: "incomplete_render", retryable: false, message: `FFmpeg rendered ${clipPaths.length} of ${scenes.length} required scene clips.` } };
    }

    const listPath = path.join(storageDir, "temp", `${videoId}_ailist.txt`);
    const listContent = clipPaths.map(p => `file '${p.replace(/\\/g, "/")}'`).join("\n");
    await writeFile(listPath, listContent);

    const assPath = path.join(storageDir, "subtitles", `${videoId}.ass`);
    const hasSubs = existsSync(assPath);
    const assFilter = assFilterArg(assPath);

    const colorGrade = "eq=contrast=1.15:saturation=1.2:brightness=0.02";
    const vfFinal = hasSubs ? `${colorGrade},${assFilter}` : colorGrade;

    await execFileAsync(FFMPEG, ["-y", "-f", "concat", "-safe", "0", "-i", listPath, "-i", mixedPath, "-vf", vfFinal, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-r", String(frameRate), "-c:a", "aac", "-shortest", "-t", String(duration), outputPath], { timeout: 300000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
    const ok = existsSync(outputPath) && statSync(outputPath).size > 100000;
    return ok ? {
      success: true,
      provider: results.every((result) => String(result?.provider || "").startsWith("pollinations")) ? "pollinations-images-ken-burns" : "mixed-image-providers-ken-burns",
      mediaType: "AI still + motion",
      sceneCount: scenes.length,
      assetProvenance: scenes.map((scene, sceneIndex) => ({
        sceneIndex,
        assetId: results[sceneIndex]?.predictionId || `${videoId}_scene${sceneIndex}`,
        provider: results[sceneIndex]?.provider || "unknown",
        model: results[sceneIndex]?.model || null,
        kind: results[sceneIndex]?.kind || "ai-generated",
        createdAt: new Date().toISOString(),
        source: results[sceneIndex]?.cached ? "Prompt-hash cache" : "Generated still image with local Ken Burns motion",
        license: results[sceneIndex]?.license || "provider terms unknown; review before commercial use",
        commercialUse: false,
        fallback: false,
      })),
    } : false;
  } catch (err) {
    const code = err && typeof err === "object" && typeof err.code === "string" ? err.code : "render_failed";
    console.error("AI Scene render failed.", { code });
    return { success: false, error: { category: code === "ENOENT" ? "ffmpeg_unavailable" : "render_failed", retryable: false, message: code === "ENOENT" ? "FFmpeg is unavailable; install/configure FFmpeg before rendering." : "The Gen-AI scene renderer failed before a validated MP4 was produced." } };
  }
}
