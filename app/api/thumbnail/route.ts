import { NextRequest, NextResponse } from "next/server";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "fs/promises";
import { existsSync } from "fs";
import { execFile } from "child_process";
import { promisify } from "util";
import { randomBytes, randomUUID } from "crypto";
import os from "os";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { validateThumbnailImage } from "@/lib/video-pipeline.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const execFileAsync = promisify(execFile);

const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const RENDER_TIMEOUT_MS = 30_000;
const MAX_BODY_CHARS = 20_000;

// Per-user limit: at most RATE_MAX requests in RATE_WINDOW_MS.
const RATE_MAX = 12;
const RATE_WINDOW_MS = 60_000;
// How many FFmpeg processes may run at the same time on this server.
const MAX_CONCURRENT = Math.max(1, Number(process.env.THUMBNAIL_MAX_CONCURRENT) || 2);

const DEFAULT_CTA = "WATCH NOW";

const DIMENSIONS = {
  "9:16": [1080, 1920],
  "16:9": [1280, 720],
  "1:1": [1080, 1080],
} as const;
type AspectRatio = keyof typeof DIMENSIONS;

type Theme = { bg: string; accent: string; secondary: string; label: string };

const THEMES: Record<string, Theme> = {
  cinematic: { bg: "090B18", accent: "FF304F", secondary: "711C91", label: "CINEMATIC" },
  fakes: { bg: "10121C", accent: "FFD166", secondary: "9B5DE5", label: "FAKES" },
  mysteries: { bg: "10091F", accent: "C77DFF", secondary: "5A189A", label: "MYSTERIES" },
  brainrot: { bg: "061A12", accent: "57FF9A", secondary: "007F5F", label: "BRAINROT" },
  quiz: { bg: "071B2B", accent: "36DFFF", secondary: "2457C5", label: "QUIZ" },
  avatar: { bg: "071B13", accent: "69F0AE", secondary: "00897B", label: "AVATAR" },
  localizer: { bg: "201007", accent: "FF9F43", secondary: "C44500", label: "LOCALIZER" },
  psychology: { bg: "11091F", accent: "C4A1FF", secondary: "7028E4", label: "PSYCHOLOGY" },
  stoicism: { bg: "14171D", accent: "D5D9E0", secondary: "626B7A", label: "STOICISM" },
  quotes: { bg: "1B1008", accent: "FFD166", secondary: "B45309", label: "QUOTES" },
  businesslessons: { bg: "071523", accent: "55B7FF", secondary: "1759C5", label: "BUSINESS" },
  storytelling: { bg: "1B0810", accent: "FF6685", secondary: "A4133C", label: "STORYTELLING" },
  startupstories: { bg: "061925", accent: "48E0E4", secondary: "087E8B", label: "STARTUP STORIES" },
  luxury: { bg: "171205", accent: "FFD778", secondary: "9D7416", label: "LUXURY" },
  history: { bg: "19100A", accent: "E4B77A", secondary: "80552D", label: "HISTORY" },
  horror: { bg: "130607", accent: "FF4545", secondary: "760D16", label: "HORROR" },
  motivation: { bg: "1C0D05", accent: "FF9B54", secondary: "D9480F", label: "MOTIVATION" },
  facts: { bg: "071427", accent: "4DE2FF", secondary: "2855C5", label: "FACTS" },
  ainews: { bg: "071427", accent: "42DFFF", secondary: "3949AB", label: "AI NEWS" },
  // No category label is drawn for the generic theme.
  general: { bg: "100C20", accent: "FF75B5", secondary: "6C35C9", label: "" },
};

// In-memory state, kept on globalThis so Next.js hot reload does not reset it.
// It is per server process; with several instances move the rate limit to Redis.
const globalStore = globalThis as unknown as {
  __thumbRate?: Map<string, number[]>;
  __thumbRunning?: { count: number };
};
if (!globalStore.__thumbRate) globalStore.__thumbRate = new Map<string, number[]>();
if (!globalStore.__thumbRunning) globalStore.__thumbRunning = { count: 0 };
const rateBuckets: Map<string, number[]> = globalStore.__thumbRate;
const running: { count: number } = globalStore.__thumbRunning;

function fail(
  status: number,
  code: string,
  error: string,
  requestId: string,
  headers?: Record<string, string>
) {
  return NextResponse.json({ success: false, code, error, requestId }, { status, headers });
}

// Returns 0 when allowed, otherwise the seconds to wait.
function rateLimitRetryAfterSec(key: string): number {
  const now = Date.now();
  const recent = (rateBuckets.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    rateBuckets.set(key, recent);
    return Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - recent[0])) / 1000));
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > 5_000) {
    for (const [k, times] of rateBuckets) {
      if (!times.some((t) => now - t < RATE_WINDOW_MS)) rateBuckets.delete(k);
    }
  }
  return 0;
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";

  return Array.from(
    value
      .normalize("NFKC")
      // control characters (tabs, newlines, NUL, DEL ...) become spaces
      .replace(/[\u0000-\u001F\u007F]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  )
    .slice(0, maxLength)
    .join("")
    .trim();
}

function charLength(value: string): number {
  return Array.from(value).length;
}

function wrapWords(
  value: string,
  maxChars: number,
  maxLines: number
): { lines: string[]; truncated: boolean } {
  const words = value.split(/\s+/).filter(Boolean);

  // A single word longer than a line is split, so it can never run off the canvas.
  const tokens: string[] = [];
  for (const word of words) {
    const chars = Array.from(word);
    if (chars.length <= maxChars) {
      tokens.push(word);
    } else {
      for (let i = 0; i < chars.length; i += maxChars) {
        tokens.push(chars.slice(i, i + maxChars).join(""));
      }
    }
  }

  const lines: string[] = [];
  let current = "";
  let truncated = false;

  for (const token of tokens) {
    const candidate = current ? `${current} ${token}` : token;
    if (charLength(candidate) <= maxChars) {
      current = candidate;
      continue;
    }
    lines.push(current);
    current = token;
    if (lines.length >= maxLines) {
      truncated = true;
      current = "";
      break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);

  // Plain ASCII dots: not every font has the "…" glyph.
  // The last line drops whole words until the dots fit, so a word is not cut in half.
  if (truncated && lines.length > 0) {
    let base = lines[lines.length - 1];
    while (charLength(base) + 3 > maxChars) {
      const lastSpace = base.lastIndexOf(" ");
      if (lastSpace > 0) {
        base = base.slice(0, lastSpace);
      } else {
        base = Array.from(base).slice(0, Math.max(1, maxChars - 3)).join("");
        break;
      }
    }
    lines[lines.length - 1] = `${base}...`;
  }

  return { lines, truncated };
}

// Shrinks the font so the longest line stays inside the safe width (rough glyph-width estimate).
function fitFontSize(lines: string[], baseSize: number, maxWidthPx: number): number {
  const longest = Math.max(1, ...lines.map(charLength));
  const estimated = Math.floor(maxWidthPx / (longest * 0.62));
  return Math.max(28, Math.min(baseSize, estimated));
}

function pickFont(text: string): string {
  const fontsDir = path.join(process.cwd(), "public", "fonts");
  const devanagariFont = path.join(fontsDir, "NotoSansDevanagari-Bold.ttf");
  const needsDevanagari = /[\u0900-\u097F]/.test(text);

  const latinCandidates =
    process.platform === "win32"
      ? [path.join(fontsDir, "Inter-Bold.ttf"), "C:\\Windows\\Fonts\\arialbd.ttf", devanagariFont]
      : [
          path.join(fontsDir, "Inter-Bold.ttf"),
          "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
          devanagariFont,
        ];

  // Hindi text must use a font that has Devanagari glyphs, otherwise it renders as empty boxes.
  const candidates = needsDevanagari ? [devanagariFont, ...latinCandidates] : latinCandidates;
  return candidates.find((candidate) => existsSync(candidate)) || "";
}

// Text is never put into the filter string. Each line is written to a small UTF-8 file and read by
// drawtext (textfile=). That removes every escaping problem (quotes, colons, percent signs, commas,
// Hindi text) and any chance of injecting filter options through user text. All file names here are
// plain relative names because FFmpeg runs with the work directory as its cwd.
function drawText(opts: {
  textFile: string;
  hasFont: boolean;
  size: number;
  color: string;
  y: number;
}): string {
  const fontOption = opts.hasFont ? "fontfile=font.ttf:" : "";
  return (
    `drawtext=${fontOption}textfile=${opts.textFile}:expansion=none:fontsize=${opts.size}` +
    `:fontcolor=0x${opts.color}:x=(w-text_w)/2:y=${opts.y}` +
    `:shadowcolor=black@0.8:shadowx=3:shadowy=4`
  );
}

async function readJsonBody(
  req: NextRequest
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; tooLarge: boolean }> {
  let raw = "";
  try {
    raw = await req.text();
  } catch {
    return { ok: false, tooLarge: false };
  }
  if (raw.length > MAX_BODY_CHARS) return { ok: false, tooLarge: true };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, tooLarge: false };
    }
    return { ok: true, body: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, tooLarge: false };
  }
}

export async function POST(req: NextRequest) {
  const requestId = randomUUID();
  const startedAt = Date.now();

  let slotTaken = false;
  let workDir: string | null = null;

  try {
    const session = await getServerSession(authOptions);
    if (!session) return fail(401, "UNAUTHORIZED", "Please log in first.", requestId);

    const sessionUser = session.user as { id?: string; email?: string | null } | undefined;
    const rateKey = sessionUser?.id || sessionUser?.email || "unknown";
    const retryAfterSec = rateLimitRetryAfterSec(rateKey);
    if (retryAfterSec > 0) {
      return fail(
        429,
        "RATE_LIMITED",
        `Too many thumbnails requested. Try again in ${retryAfterSec}s.`,
        requestId,
        { "Retry-After": String(retryAfterSec) }
      );
    }

    const parsed = await readJsonBody(req);
    if (!parsed.ok) {
      return parsed.tooLarge
        ? fail(413, "PAYLOAD_TOO_LARGE", "Request body is too large.", requestId)
        : fail(400, "INVALID_JSON", "Request body must be a valid JSON object.", requestId);
    }
    const body = parsed.body;

    const title = cleanText(body.title, 180);
    const boldText = cleanText(body.boldText, 100);
    const ctaText = cleanText(body.ctaText, 24).toUpperCase() || DEFAULT_CTA;
    const category =
      typeof body.category === "string"
        ? body.category.toLowerCase().replace(/[^a-z]/g, "")
        : "general";

    const videoType = body.videoType;
    if (videoType !== "shorts" && videoType !== "long") {
      return fail(400, "INVALID_VIDEO_TYPE", "videoType must be shorts or long.", requestId);
    }
    const isShorts = videoType === "shorts";

    const aspectRatio = typeof body.aspectRatio === "string" ? body.aspectRatio : isShorts ? "9:16" : "16:9";
    if (!(aspectRatio in DIMENSIONS)) {
      return fail(400, "INVALID_ASPECT_RATIO", "Choose 9:16, 16:9, or 1:1 for the thumbnail format.", requestId);
    }

    if (!title && !boldText) {
      return fail(400, "MISSING_TEXT", "Title or boldText is required.", requestId);
    }

    const [width, height] = DIMENSIONS[aspectRatio as AspectRatio];
    const theme = THEMES[category] || THEMES.general;
    const displayTitle = (boldText || title).toUpperCase();

    // Layout
    const { lines } = wrapWords(displayTitle, isShorts ? 17 : 23, isShorts ? 4 : 3);
    if (lines.length === 0) {
      return fail(400, "MISSING_TEXT", "Title or boldText is required.", requestId);
    }

    const font = pickFont(`${displayTitle} ${ctaText}`);
    const hasFont = Boolean(font);

    const titleSize = fitFontSize(lines, isShorts ? 82 : 76, Math.round(width * 0.8));
    const lineGap = Math.round(titleSize * 1.28);
    const blockHeight = lines.length * lineGap;
    const startY = Math.round((height - blockHeight) / 2);
    const accentWidth = Math.round(width * 0.025);
    const topBarHeight = Math.round(height * 0.014);

    // Too many parallel FFmpeg processes would starve the rest of the app.
    if (running.count >= MAX_CONCURRENT) {
      return fail(503, "BUSY", "Thumbnail renderer is busy. Please retry in a few seconds.", requestId, {
        "Retry-After": "3",
      });
    }
    running.count += 1;
    slotTaken = true;

    workDir = await mkdtemp(path.join(os.tmpdir(), "thumb-"));
    if (hasFont) await copyFile(font, path.join(workDir, "font.ttf"));

    const filters: string[] = [
      `drawbox=x=0:y=0:w=${width}:h=${topBarHeight}:color=0x${theme.accent}:t=fill`,
      `drawbox=x=0:y=0:w=${accentWidth}:h=${height}:color=0x${theme.accent}:t=fill`,

      // Layered geometric accents
      `drawbox=x=${Math.round(width * 0.64)}:y=${Math.round(height * 0.15)}:w=${Math.round(width * 0.38)}:h=${Math.round(height * 0.2)}:color=0x${theme.secondary}@0.35:t=fill`,
      `drawbox=x=${Math.round(width * 0.48)}:y=${Math.round(height * 0.68)}:w=${Math.round(width * 0.55)}:h=${Math.round(height * 0.16)}:color=0x${theme.accent}@0.12:t=fill`,

      // Central contrast panel
      `drawbox=x=${Math.round(width * 0.07)}:y=${Math.round(height * 0.27)}:w=${Math.round(width * 0.86)}:h=${Math.round(height * 0.46)}:color=black@0.38:t=fill`,
    ];

    if (theme.label) {
      await writeFile(path.join(workDir, "cat.txt"), theme.label, "utf8");
      filters.push(
        drawText({
          textFile: "cat.txt",
          hasFont,
          size: isShorts ? 30 : 25,
          color: theme.accent,
          y: Math.round(height * 0.2),
        })
      );
    }

    for (let i = 0; i < lines.length; i += 1) {
      const fileName = `line${i}.txt`;
      await writeFile(path.join(workDir, fileName), lines[i], "utf8");
      filters.push(
        drawText({
          textFile: fileName,
          hasFont,
          size: titleSize,
          color: i === 0 ? "FFFFFF" : theme.accent,
          y: startY + i * lineGap,
        })
      );
    }

    // Bottom accent and footer call to action
    await writeFile(path.join(workDir, "cta.txt"), ctaText, "utf8");
    filters.push(
      `drawbox=x=${Math.round(width * 0.34)}:y=${Math.round(height * 0.79)}:w=${Math.round(width * 0.32)}:h=${Math.max(2, Math.round(height * 0.009))}:color=0x${theme.accent}:t=fill`,
      drawText({
        textFile: "cta.txt",
        hasFont,
        size: isShorts ? 27 : 23,
        color: "FFFFFF",
        y: Math.round(height * 0.83),
      })
    );

    const renderedPath = path.join(workDir, "out.jpg");

    try {
      await execFileAsync(
        FFMPEG,
        [
          "-hide_banner",
          "-loglevel",
          "error",
          "-nostdin",
          "-y",
          "-f",
          "lavfi",
          "-i",
          `color=c=0x${theme.bg}:s=${width}x${height}:d=1`,
          "-vf",
          filters.join(","),
          "-frames:v",
          "1",
          "-update",
          "1",
          "-q:v",
          "2",
          "out.jpg",
        ],
        { cwd: workDir, timeout: RENDER_TIMEOUT_MS, windowsHide: true, maxBuffer: 2 * 1024 * 1024 }
      );
    } catch (error: unknown) {
      const err = error as NodeJS.ErrnoException & { killed?: boolean; stderr?: string };
      console.error(`[THUMBNAIL] render failed requestId=${requestId}`, {
        code: err.code,
        killed: err.killed,
        stderr: String(err.stderr || "").slice(-600),
      });

      if (err.code === "ENOENT") {
        return fail(500, "RENDERER_UNAVAILABLE", "Thumbnail service is not configured on this server.", requestId);
      }
      if (err.killed) {
        return fail(504, "RENDER_TIMEOUT", "Thumbnail generation took too long. Please try again.", requestId);
      }
      return fail(500, "RENDER_FAILED", "Thumbnail generation failed. Please try again.", requestId);
    }

    if (!existsSync(renderedPath)) {
      console.error(`[THUMBNAIL] output file missing requestId=${requestId}`);
      return fail(500, "RENDER_FAILED", "Thumbnail file was not created.", requestId);
    }

    // Validate BEFORE the file reaches storage, so a bad render is never served or linked.
    const thumbnailCheck = await validateThumbnailImage(renderedPath, width, height);
    if (!thumbnailCheck.valid) {
      console.error(`[THUMBNAIL] validation failed requestId=${requestId}`, thumbnailCheck);
      return NextResponse.json(
        {
          success: false,
          code: "VALIDATION_FAILED",
          error: "Generated thumbnail failed JPEG decode, size, or dimension validation.",
          thumbnailCheck,
          requestId,
        },
        { status: 422 }
      );
    }

    // Final location. The /api/storage/thumbnails/... route reads from this folder.
    // On hosts with a temporary disk this folder must be a persistent volume (or move to R2/S3).
    const thumbnailDir = path.join(process.cwd(), "storage", "thumbnails");
    await mkdir(thumbnailDir, { recursive: true });

    const fileName = `thumb_${Date.now()}_${randomBytes(4).toString("hex").slice(0, 6)}.jpg`;
    await copyFile(renderedPath, path.join(thumbnailDir, fileName));

    const thumbnailUrl = `/api/storage/thumbnails/${fileName}`;

    console.info(
      `[THUMBNAIL] created requestId=${requestId} file=${fileName} ${width}x${height} bytes=${thumbnailCheck.bytes} ms=${Date.now() - startedAt}`
    );

    return NextResponse.json({
      success: true,
      thumbnailUrl,
      url: thumbnailUrl,
      fileName,
      width,
      height,
      format: thumbnailCheck.format,
      bytes: thumbnailCheck.bytes,
      requestId,
      durationMs: Date.now() - startedAt,
    });
  } catch (error: unknown) {
    // Details go to the server log only; the client gets a generic message.
    console.error(`[THUMBNAIL] unexpected error requestId=${requestId}`, error);
    return fail(500, "INTERNAL_ERROR", "Unexpected thumbnail generation error.", requestId);
  } finally {
    if (slotTaken) running.count = Math.max(0, running.count - 1);
    if (workDir) await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}