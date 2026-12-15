import { NextRequest, NextResponse } from "next/server";
import { execFile } from "child_process";
import { promisify } from "util";
import path from "path";
import os from "os";
import fs from "fs";
import { getYoutubeCookiesPath, getYtDlpBinary } from "@/lib/youtube-cookies";

const execFileAsync = promisify(execFile);

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let filePath = "";
  try {
    const { url } = await req.json();
    if (!url || !/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(url)) {
      return NextResponse.json({ error: "Invalid YouTube URL" }, { status: 400 });
    }

    const cookiesPath = getYoutubeCookiesPath();
    const ytDlpBin = await getYtDlpBinary();
    const outputDir = process.env.DOWNLOAD_DIR || os.tmpdir();
    const outputTemplate = path.join(outputDir, "%(id)s.%(ext)s");

    const args = [
      "--no-playlist",
      "--no-cache-dir",
      "--js-runtimes", `node:${process.execPath}`,
      "-f", "best[height<=720][ext=mp4]/best[ext=mp4]/best",
      "-o", outputTemplate,
      "--print", "after_move:filepath",
      url,
    ];

    if (cookiesPath) {
      args.unshift("--cookies", cookiesPath);
    }

    const { stdout } = await execFileAsync(ytDlpBin, args, {
      maxBuffer: 1024 * 1024 * 20,
      timeout: 55000,
      env: {
        ...process.env,
        HOME: os.tmpdir(),
        XDG_CACHE_HOME: os.tmpdir(),
      },
    });

    filePath = stdout.trim().split("\n").pop()?.trim() || "";

    if (!filePath || !fs.existsSync(filePath)) {
      return NextResponse.json(
        { error: "Video download failed", stdout },
        { status: 500 }
      );
    }

    const fileBuffer = fs.readFileSync(filePath);
    if (!process.env.DOWNLOAD_DIR) {
      fs.unlinkSync(filePath);
    }

    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": `attachment; filename="${path.basename(filePath)}"`,
      },
    });
  } catch (err: unknown) {
    const anyErr = err as { message?: string; stderr?: string; stdout?: string };
    return NextResponse.json(
      {
        error: anyErr?.message || "Download failed",
        stderr: anyErr?.stderr || "",
        stdout: anyErr?.stdout || "",
      },
      { status: 500 }
    );
  }
}
