import { NextResponse } from "next/server";
import { existsSync, createReadStream } from "fs";
import { exec } from "child_process";
import { promisify } from "util";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptSocialToken } from "@/lib/social-account-crypto";
import { assertPublishApproval } from "@/lib/publishing-state.mjs";

const execAsync = promisify(exec);
const GRAPH   = "https://graph.facebook.com/v19.0";
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";

const CAT_TAGS = {
  cinematic:       "#cinematic #stoicism #mindset #motivation #darkpsychology #sigmagrindset #reels #viral #shorts #aesthetic",
  fakes:           "#twitter #faketexts #threads #reddit #imessage #viral #reels #trending #mindblowing #storytime",
  mysteries:       "#mystery #conspiracy #creepy #horror #scary #space #unexplained #alien #dark #reels",
  brainrot:        "#brainrot #subwaysurfers #asmr #satisfying #gameplay #viral #reels #trend #funny #shorts",
  quiz:            "#quiz #trivia #iqtest #gk #challenge #testyourknowledge #reels #viral #educational #mindset",
  avatar:          "#ainews #tech #future #hologram #ai #innovations #trending #reels #digital #technology",
  localizer:       "#global #multilingual #content #viral #reels #trending #shorts #india #hindi",
  psychology:      "#psychology #mentalhealth #mindset #hindi #india #viral #shorts #brain #psychologyfacts #darkpsychology",
  stoicism:        "#stoicism #philosophy #mindset #hindi #india #viral #motivation #discipline #wisdom #stoic",
  quotes:          "#quotes #motivation #hindi #india #viral #inspiration #quotesoftheday #positivity #mindset #shorts",
  businesslessons: "#business #entrepreneur #startup #hindi #india #viral #money #success #motivation #investing",
  storytelling:    "#story #emotional #hindi #india #kahani #reels #viral #shorts #feelings #desi",
  luxury:          "#luxury #lifestyle #rich #hindi #india #viral #wealth #premium #expensive #exclusive",
  history:         "#history #india #facts #hindi #viral #itihas #interesting #knowledge #education #shorts",
  horror:          "#horror #scary #bhoot #hindi #india #horrorreels #viral #shorts #creepy #ghost",
  motivation:      "#motivation #success #mindset #hindi #india #viral #inspiration #hustle #believe #goals",
  facts:           "#facts #amazingfacts #hindi #india #viral #knowledge #shorts #interesting #didyouknow #science",
  general:         "#viral #trending #india #reels #foryoupage #hindi #shorts #explore #desi #content",
};

async function getVideoDuration(input) {
  try {
    const { stdout } = await execAsync(`"${FFPROBE}" -v error -show_entries format=duration -of csv=p=0 "${input}"`, { timeout: 15000 });
    return parseFloat(stdout.trim()) || 30;
  } catch { return 30; }
}

async function encodeForInstagram(inputPath, outputPath, maxDur) {
  const duration = await getVideoDuration(inputPath);
  const trimDur  = Math.min(duration || 60, maxDur);
  console.log("Encoding for Instagram: " + trimDur.toFixed(1) + "s");
  try {
    await execAsync(
      `"${FFMPEG}" -y -i "${inputPath}" -t ${trimDur} ` +
      `-vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30" ` +
      `-c:v libx264 -profile:v baseline -level:v 3.1 ` +
      `-pix_fmt yuv420p -b:v 3500k -maxrate 3500k -bufsize 7000k ` +
      `-bf 0 -g 30 -keyint_min 30 -sc_threshold 0 ` +
      `-c:a aac -ar 44100 -ac 2 -b:a 128k -movflags +faststart ` +
      `"${outputPath}"`,
      { timeout: 300000 }
    );
    if (existsSync(outputPath)) return { path: outputPath, duration: await getVideoDuration(outputPath) };
  } catch(e) { console.log("IG Encode err:", e.message.slice(0, 80)); }
  return null;
}

async function waitForContainer(containerId, token) {
  console.log("Waiting for Instagram container: " + containerId);
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 5000));
    try {
      const res  = await fetch(`${GRAPH}/${containerId}?fields=status_code,status&access_token=${token}`, { signal: AbortSignal.timeout(10000) });
      const data = await res.json();
      if (data.status_code === "FINISHED") return true;
      if (data.status_code === "ERROR") throw new Error("Instagram processing failed: " + (data.status || "error"));
    } catch(e) {
      if (e.message.includes("Instagram processing failed")) throw e;
    }
  }
  throw new Error("Container timeout after 200s");
}

async function uploadToCloudinary(filePath, videoId) {
  const { v2: cloudinary } = await import("cloudinary");
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: "video", public_id: "youtubeauto/ig_" + videoId, overwrite: true, timeout: 600000 },
      (error, result) => {
        if (error) return reject(new Error("Cloudinary Error: " + error.message));
        if (!result?.secure_url) return reject(new Error("Cloudinary: no URL returned"));
        resolve(result.secure_url);
      }
    );
    createReadStream(filePath).pipe(stream);
  });
}

export async function POST(req) {
  let publishRecordId = null;
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    const body        = await req.json();
    publishRecordId = typeof body.publishRecordId === "string" ? body.publishRecordId : null;
    if (!publishRecordId) return NextResponse.json({ error: "Create and explicitly approve a persisted publish draft before upload." }, { status: 403 });
    const approvalRecord = await prisma.publishRecord.findFirst({ where: { id: publishRecordId, userId, platform: "instagram" } });
    const rawUrl = body.cloudUrl || body.videoUrl || "";
    const approval = assertPublishApproval(approvalRecord, { platform: "instagram", videoUrl: rawUrl });
    if (!approval.approved) return NextResponse.json({ error: "Stored user approval for this exact Instagram video is required." }, { status: 403 });
    await prisma.publishRecord.update({ where: { id: publishRecordId }, data: { state: "publishing" } });
    const account = await prisma.socialAccount.findFirst({ where: { userId, provider: "instagram", isConnected: true, ...(body.igAccountId ? { platformUserId: body.igAccountId } : {}) } });
    const token = account ? decryptSocialToken(account.accessToken) : null;
    const igUserId = account?.platformUserId;

    if (!token)    return NextResponse.json({ error: "Instagram not connected." }, { status: 401 });
    if (!igUserId) return NextResponse.json({ error: "Instagram User ID missing." }, { status: 400 });

    const { caption, category, videoId, title } = body;
    if (!rawUrl) return NextResponse.json({ error: "videoUrl required" }, { status: 400 });

    const storageDir = path.join(process.cwd(), "storage");
    const igVid      = String(videoId || Date.now()).replace(/[^a-z0-9_]/gi, "_");
    const tempDir    = path.join(storageDir, "temp");
    const { mkdirSync } = await import("fs");
    mkdirSync(tempDir, { recursive: true });
    const outPath = path.join(tempDir, "ig_final_" + igVid + ".mp4");

    let encoded   = null;
    let publicUrl = null;

    if (rawUrl.includes("cloudinary.com")) {
      publicUrl = rawUrl;
    } else {
      const localPart = path.basename(rawUrl.split("?")[0]);
      if (!/^[a-zA-Z0-9_-]+\.(mp4|mov|webm|m4v)$/i.test(localPart)) return NextResponse.json({ error: "Invalid video file." }, { status: 400 });
      const videoDir = path.resolve(storageDir, "videos");
      const filePath = path.resolve(videoDir, localPart);
      if (!filePath.startsWith(videoDir + path.sep) || !existsSync(filePath)) return NextResponse.json({ error: "Video file not found." }, { status: 404 });
      const { statSync } = await import("fs");
      if (statSync(filePath).size > 100 * 1024 * 1024) return NextResponse.json({ error: "Video exceeds the 100 MB upload limit." }, { status: 413 });
      encoded = await encodeForInstagram(filePath, outPath, 59);
    }

    if (encoded && !publicUrl) {
      if (process.env.CLOUDINARY_CLOUD_NAME) {
        console.log("Uploading Instagram trim to Cloudinary...");
        publicUrl = await uploadToCloudinary(encoded.path, igVid);
      } else {
        const domain = process.env.NEXT_PUBLIC_APP_URL;
        if (!domain) return NextResponse.json({ error: "Set NEXT_PUBLIC_APP_URL or configure Cloudinary to publish an Instagram video." }, { status: 503 });
        publicUrl = `${domain}/storage/temp/${path.basename(encoded.path)}`;
      }
    }

    if (!publicUrl) return NextResponse.json({ error: "Public video URL generation failed" }, { status: 500 });

    const catKey   = (category || "general").toLowerCase().replace(/[^a-z]/g, "");
    const tags     = CAT_TAGS[catKey] || CAT_TAGS.general;
    const finalCap = (caption || title || "Viral Video").slice(0, 2000) + "\n\n" + tags;

    const containerRes = await fetch(`${GRAPH}/${igUserId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ media_type: "REELS", video_url: publicUrl, caption: finalCap, share_to_feed: true, access_token: token }),
      signal: AbortSignal.timeout(30000),
    });

    const container = await containerRes.json();
    if (container.error) throw new Error(`Instagram API Error: ${container.error.message}`);

    await waitForContainer(container.id, token);

    let published = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const publishRes = await fetch(`${GRAPH}/${igUserId}/media_publish`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ creation_id: container.id, access_token: token }),
          signal: AbortSignal.timeout(30000),
        });
        published = await publishRes.json();
        if (published.id) break;
      } catch(e) {
        if (attempt === 3) throw e;
        await new Promise(r => setTimeout(r, 3000));
      }
    }

    try {
      const { unlink } = await import("fs/promises");
      if (existsSync(outPath)) await unlink(outPath);
    } catch {}

    await prisma.publishRecord.update({ where: { id: publishRecordId }, data: { state: "published", publishedAt: new Date(), externalId: published?.id } });
    return NextResponse.json({
      success: true,
      postId: published?.id,
      url: "https://www.instagram.com/reel/" + published?.id + "/",
    });

  } catch(err) {
    if (publishRecordId) await prisma.publishRecord.update({ where: { id: publishRecordId }, data: { state: "failed", errorCode: "instagram_upload_failed", retryCount: { increment: 1 } } }).catch(() => undefined);
    console.error("Instagram publish failed.", { name: err?.name || "Error", code: typeof err?.code === "string" ? err.code : "provider_error" });
    return NextResponse.json({ error: "Instagram publishing failed. Check account authorization and provider status." }, { status: 502 });
  }
}
