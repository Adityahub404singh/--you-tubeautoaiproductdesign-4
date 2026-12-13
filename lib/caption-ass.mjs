import path from "node:path";

/**
 * Caption (ASS) generation for the video renderer.
 *
 * Why this file exists (verified with libass + the bundled Noto Sans Devanagari):
 *  - Hindi/Devanagari needs a font that has the glyphs ("Arial" does not).
 *  - libass must be told where the bundled font lives (`fontsdir`) and must use
 *    complex shaping (`shaping=complex`), otherwise vowel signs (matras) are
 *    placed wrongly (e.g. "कि" is drawn as "क" + "ि").
 *  - A non-zero ASS `Spacing` breaks Devanagari clusters (dotted circles appear),
 *    so Indic text always uses Spacing 0.
 *  - The ASS canvas must match the real output size, otherwise 1:1, 4:5 and 720p
 *    renders get stretched/misplaced captions.
 */

const DEVANAGARI = /[\u0900-\u097F]/u;
export const hasDevanagari = (text) => DEVANAGARI.test(String(text || ""));

export const DEVANAGARI_FONT = "Noto Sans Devanagari";
export const LATIN_FONT = "Arial";

export function defaultFontsDir() {
  return process.env.CAPTION_FONTS_DIR || path.join(process.cwd(), "public", "fonts");
}

/** Escape a filesystem path for use inside an FFmpeg filter option value. */
export function escapeFilterPath(value) {
  return String(value || "").replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

/** Build the FFmpeg `ass=` filter with the bundled fonts and complex text shaping. */
export function assFilterArg(subtitlePath, { fontsDir = defaultFontsDir() } = {}) {
  if (!subtitlePath) return "";
  return `ass='${escapeFilterPath(subtitlePath)}':fontsdir='${escapeFilterPath(fontsDir)}':shaping=complex`;
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));

function layoutFor(width, height) {
  const portrait = height > width;
  const landscape = width > height;
  const base = Math.min(width, height);
  return {
    portrait,
    fontSize: Math.round(landscape ? base * 0.0444 : base * 0.0611),
    titleSize: Math.round(landscape ? base * 0.0296 : base * 0.037),
    marginX: Math.round(landscape ? width * 0.078 : width * 0.085),
    marginBottom: Math.round(height * (landscape ? 0.109 : portrait ? 0.172 : 0.14)),
    maxWords: landscape ? 6 : 4,
    maxChars: landscape ? 42 : 25,
  };
}

export function generateASS(
  script,
  duration,
  isShorts,
  category = "general",
  sceneTimeline = [],
  speechTimings = null,
  { width, height } = {},
) {
  if (!script || script.length < 5) return null;
  const W = Number(width) > 0 ? Math.round(Number(width)) : isShorts ? 1080 : 1920;
  const H = Number(height) > 0 ? Math.round(Number(height)) : isShorts ? 1920 : 1080;
  const layout = layoutFor(W, H);
  const { fontSize, titleSize, marginX, marginBottom, maxWords, maxChars } = layout;

  const clean = (value) => String(value || "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\*{1,3}/g, "")
    .replace(/#+\s/g, "")
    .replace(/[{}]/g, "")
    .replace(/\\/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const sourceWords = clean(script).split(" ").filter(Boolean);
  if (!sourceWords.length) return null;

  const time = (seconds) => {
    const safe = clamp(seconds, 0, duration);
    const hours = Math.floor(safe / 3600);
    const minutes = Math.floor((safe % 3600) / 60);
    const secs = Math.floor(safe % 60);
    const cs = Math.min(99, Math.floor((safe % 1) * 100));
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
  };
  const color = (hex) => {
    const value = String(hex).replace("#", "");
    return `&H00${value.slice(4, 6)}${value.slice(2, 4)}${value.slice(0, 2)}`;
  };
  const palettes = {
    business: { accent: "55D6BE", highlight: "F5C96A" }, startupstories: { accent: "55D6BE", highlight: "F5C96A" },
    psychology: { accent: "A99BFF", highlight: "F4D77A" }, motivation: { accent: "F3A95F", highlight: "FFE08A" },
    history: { accent: "C7A77A", highlight: "F0D6A4" }, storytelling: { accent: "D88D9A", highlight: "F5C9A5" },
    general: { accent: "79B8FF", highlight: "F5D16B" },
  };
  const key = String(category || "general").toLowerCase().replace(/[^a-z]/g, "");
  const palette = palettes[key] || (key.includes("business") || key.includes("startup") ? palettes.business : palettes.general);
  const indic = hasDevanagari(script) || (Array.isArray(speechTimings?.segments) && speechTimings.segments.some((s) => hasDevanagari(s.word || s.text)));
  const font = indic ? DEVANAGARI_FONT : LATIN_FONT;
  // Spacing must stay 0 for Devanagari or libass splits the letter clusters.
  const spacing = indic ? 0 : 0.2;
  const titleSpacing = indic ? 0 : 1.2;
  // Noto Sans Devanagari has tall line metrics, so at the same nominal size its glyphs look
  // much smaller than Latin text (measured ~33% vs ~59% of the width). Scale it up to match.
  const sizeScale = indic ? 1.45 : 1;
  const captionSize = Math.round(fontSize * sizeScale);
  const titleFontSize = Math.round(titleSize * (indic ? 1.35 : 1));
  const primary = color("F8F7F2");
  const highlight = color(palette.highlight);

  // Prefer real word timestamps; otherwise spread each scene's narration over the scene.
  let timedWords = [];
  if (Array.isArray(speechTimings?.segments) && speechTimings.segments.length) {
    timedWords = speechTimings.segments.map((segment) => ({
      word: clean(segment.word || segment.text),
      start: clamp(segment.start, 0, duration),
      end: clamp(segment.end, 0, duration),
    })).filter((item) => item.word && item.end > item.start);
  }
  if (!timedWords.length && sceneTimeline.length) {
    for (const scene of sceneTimeline) {
      const words = clean(scene.narration).split(" ").filter(Boolean);
      const sceneStart = clamp(scene.startSeconds, 0, duration);
      const sceneEnd = clamp(Number(scene.endSeconds) || sceneStart + Number(scene.durationSeconds || 0), sceneStart, duration);
      const span = (sceneEnd - sceneStart) / Math.max(1, words.length);
      words.forEach((word, index) => timedWords.push({ word, start: sceneStart + index * span, end: sceneStart + (index + 1) * span }));
    }
  }
  if (!timedWords.length) {
    const span = duration / sourceWords.length;
    timedWords = sourceWords.map((word, index) => ({ word, start: index * span, end: (index + 1) * span }));
  }

  // Readable phrase cards: punctuation-aware and bounded, so a line never runs off-screen.
  const phrases = [];
  let current = [];
  let currentChars = 0;
  const flush = () => {
    if (!current.length) return;
    phrases.push({ words: current });
    current = [];
    currentChars = 0;
  };
  const endsSentence = (word) => /[.!?;:।]$/u.test(word);
  for (const item of timedWords) {
    const length = [...item.word].length;
    const nextLength = currentChars + length + (current.length ? 1 : 0);
    if (current.length && (current.length >= maxWords || nextLength > maxChars || endsSentence(current[current.length - 1].word))) flush();
    current.push(item);
    currentChars += length + 1;
    if (endsSentence(item.word)) flush();
  }
  flush();

  const emphasisTerms = /^(ai|artificial|intelligence|million|billion|percent|\d+(?:\.\d+)?%?|profit|revenue|growth|risk|founder|startup|breakthrough|secret|first|only|never|always|because|however|but|why|how)$/iu;
  const events = [];
  for (const phrase of phrases) {
    const words = phrase.words;
    if (!words.length) continue;
    const start = clamp(words[0].start, 0, duration);
    const end = clamp(Math.max(start + 0.12, words[words.length - 1].end), 0, duration);
    if (end <= start) continue;
    const karaoke = words.map((item, index) => {
      const cs = Math.max(1, Math.round((item.end - item.start) * 100));
      const raw = item.word.replace(/[,;:]$/u, "");
      const strong = emphasisTerms.test(raw) || /\d/u.test(raw) || (index === words.length - 1 && [...raw].length >= 8);
      const tint = strong ? highlight : primary;
      return `{\\kf${cs}\\c${tint}\\b1}${item.word}`;
    }).join(" ");
    const enter = "\\fscx96\\fscy96\\t(0,140,\\fscx100\\fscy100)";
    const anim = `{\\an2\\pos(${Math.round(W / 2)},${H - marginBottom})${enter}\\fad(80,0)\\bord3.2\\shad1.4\\blur0.15}`;
    events.push(`Dialogue: 0,${time(start)},${time(end)},Caption,,${marginX},${marginX},${marginBottom},,${anim}${karaoke}`);
  }

  // Scene titles: restrained, non-duplicate, short.
  const seenTitles = new Set();
  for (const scene of sceneTimeline) {
    const title = clean(scene.onScreenText || scene.title || "").slice(0, 54);
    if (!title || [...title].length < 3 || seenTitles.has(title.toLowerCase())) continue;
    seenTitles.add(title.toLowerCase());
    const start = clamp(scene.startSeconds, 0, duration);
    const end = clamp(start + Math.min(1.65, Math.max(0.9, Number(scene.durationSeconds) * 0.42 || 1.2)), start, duration);
    if (end <= start) continue;
    const titleAnim = `{\\an8\\pos(${Math.round(W / 2)},${Math.round(H * 0.145)})\\fad(180,240)\\fscx96\\fscy96\\t(0,220,\\fscx100\\fscy100)\\bord1.8\\shad1\\c${highlight}}`;
    events.push(`Dialogue: 1,${time(start)},${time(end)},Title,,${marginX},${marginX},0,,${titleAnim}${title}`);
  }

  return [
    "[Script Info]", "ScriptType: v4.00+", `PlayResX: ${W}`, `PlayResY: ${H}`,
    // 0 = smart wrapping inside the margins; a long phrase wraps instead of running off-screen.
    "WrapStyle: 0", "ScaledBorderAndShadow: yes", "YCbCr Matrix: TV.709", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Caption,${font},${captionSize},${primary},${highlight},&HCC080B10,&H96080B10,1,0,0,0,100,100,${spacing},0,1,3.2,1.4,2,${marginX},${marginX},${marginBottom},1`,
    `Style: Title,${font},${titleFontSize},${highlight},${highlight},&H99080B10,&H66080B10,1,0,0,0,100,100,${titleSpacing},0,1,1.8,1,8,${marginX},${marginX},0,1`,
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", ...events, "",
  ].join("\n");
}
