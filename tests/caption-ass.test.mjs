import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { generateASS, assFilterArg, hasDevanagari, escapeFilterPath, DEVANAGARI_FONT } from "../lib/caption-ass.mjs";

const HINDI = "आज हम सीखेंगे कि क्रिप्टोकरेंसी कैसे काम करती है। निवेश से पहले जोखिम समझना ज़रूरी है।";
const ENGLISH = "Today we learn how cryptocurrency works. Understand the risk before you invest.";
const timings = (text, d) => ({ segments: text.split(" ").map((word, i, a) => ({ word, start: i * d / a.length, end: (i + 1) * d / a.length })) });
const style = (ass, name) => ass.split("\n").find((line) => line.startsWith(`Style: ${name},`)).split(",");

test("Devanagari is detected", () => {
  assert.equal(hasDevanagari(HINDI), true);
  assert.equal(hasDevanagari(ENGLISH), false);
});

test("Hindi captions use the Devanagari font with zero letter spacing", () => {
  const ass = generateASS(HINDI, 8, true, "general", [], timings(HINDI, 8), { width: 1080, height: 1920 });
  const caption = style(ass, "Caption");
  assert.equal(caption[1], DEVANAGARI_FONT);
  assert.equal(Number(caption[13]), 0, "Spacing must be 0 or libass splits Devanagari clusters");
});

test("English captions keep the Latin font and spacing", () => {
  const ass = generateASS(ENGLISH, 8, true, "general", [], timings(ENGLISH, 8), { width: 1080, height: 1920 });
  const caption = style(ass, "Caption");
  assert.equal(caption[1], "Arial");
  assert.equal(Number(caption[13]), 0.2);
});

test("ASS canvas matches the real output size for every preset", () => {
  for (const [w, h] of [[1080, 1920], [720, 1280], [1920, 1080], [1280, 720], [1080, 1350], [1080, 1080]]) {
    const ass = generateASS(ENGLISH, 8, h > w, "general", [], timings(ENGLISH, 8), { width: w, height: h });
    assert.match(ass, new RegExp(`PlayResX: ${w}\\n`));
    assert.match(ass, new RegExp(`PlayResY: ${h}\\n`));
    assert.match(ass, /\\pos\(/);
  }
});

test("every caption event stays inside the video duration", () => {
  const ass = generateASS(HINDI, 8, true, "general", [], timings(HINDI, 8), { width: 1080, height: 1920 });
  const toSeconds = (t) => { const [h, m, s] = t.split(":"); return Number(h) * 3600 + Number(m) * 60 + Number(s); };
  const events = ass.split("\n").filter((line) => line.startsWith("Dialogue:"));
  assert.ok(events.length >= 3);
  for (const line of events) {
    const [, start, end] = line.split(",");
    assert.ok(toSeconds(end) <= 8.001 && toSeconds(start) < toSeconds(end));
  }
});

test("ass filter loads bundled fonts, complex shaping and escapes Windows paths", () => {
  const filter = assFilterArg("C:\\temp\\sub's.ass", { fontsDir: "C:\\app\\public\\fonts" });
  assert.match(filter, /^ass='C\\:\/temp\/sub\\'s\.ass':fontsdir='C\\:\/app\/public\/fonts':shaping=complex$/);
  assert.equal(escapeFilterPath("D:\\a b\\c.ass"), "D\\:/a b/c.ass");
  assert.equal(assFilterArg(""), "");
});

const ffmpegOk = spawnSync("ffmpeg", ["-hide_banner", "-filters"], { encoding: "utf8" });
const hasAss = ffmpegOk.status === 0 && /\bass\b/.test(ffmpegOk.stdout);

test("real FFmpeg render: Hindi captions burn into a valid MP4 with visible text", { skip: !hasAss && "ffmpeg with libass not available" }, () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "caption-test-"));
  try {
    const ass = generateASS(HINDI, 3, true, "general", [], timings(HINDI, 3), { width: 720, height: 1280 });
    const assPath = path.join(dir, "c.ass");
    writeFileSync(assPath, ass, "utf8");
    const out = path.join(dir, "o.mp4");
    execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=0x10131c:s=720x1280:r=30:d=3",
      "-vf", assFilterArg(assPath, { fontsDir: path.resolve("public/fonts") }), "-c:v", "libx264", "-pix_fmt", "yuv420p", out]);
    const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height,codec_name", "-of", "json", out]).toString());
    assert.equal(probe.streams[0].width, 720);
    assert.equal(probe.streams[0].height, 1280);
    // The caption must actually draw bright pixels in the lower third.
    const raw = execFileSync("ffmpeg", ["-v", "error", "-ss", "1", "-i", out, "-frames:v", "1", "-vf", "crop=720:430:0:850,format=gray", "-f", "rawvideo", "-"], { maxBuffer: 20 * 1024 * 1024 });
    let bright = 0;
    for (const value of raw) if (value > 200) bright++;
    assert.ok(bright > 300, `expected visible caption pixels, found ${bright}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
