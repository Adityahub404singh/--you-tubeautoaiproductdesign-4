import { NextRequest, NextResponse } from "next/server";
import { buildGoogleYouTubeAuthUrl } from "@/lib/yt-access-token";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId")?.trim();
  if (!userId) {
    return NextResponse.json({ error: "Missing userId" }, { status: 400 });
  }
  const state = Buffer.from(JSON.stringify({ userId, ts: Date.now() }), "utf8").toString("base64url");
  return NextResponse.redirect(buildGoogleYouTubeAuthUrl(state));
}