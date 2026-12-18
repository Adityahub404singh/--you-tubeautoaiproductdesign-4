import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { exchangeGoogleCodeForTokens, fetchYouTubeChannelInfo } from "@/lib/yt-access-token";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const stateRaw = req.nextUrl.searchParams.get("state") || "";
  const error = req.nextUrl.searchParams.get("error");
  const appBase = (process.env.NEXTAUTH_URL || process.env.APP_URL || req.nextUrl.origin).replace(/\/$/, "");

  if (error) return NextResponse.redirect(`${appBase}/dashboard/studio?yt_error=${encodeURIComponent(error)}`);
  if (!code) return NextResponse.redirect(`${appBase}/dashboard/studio?yt_error=missing_code`);

  let userId = "";
  try {
    const parsed = JSON.parse(Buffer.from(stateRaw, "base64url").toString("utf8")) as { userId?: string };
    userId = parsed.userId || "";
  } catch {
    userId = stateRaw;
  }
  if (!userId) return NextResponse.redirect(`${appBase}/dashboard/studio?yt_error=missing_user_state`);

  try {
    const tokens = await exchangeGoogleCodeForTokens(code);
    const channel = await fetchYouTubeChannelInfo(tokens.access_token);
    const expiresAt = new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000);

    const existing = await prisma.socialAccount.findFirst({
      where: { userId, provider: "youtube", platformUserId: channel.channelId },
    });

    if (existing) {
      await prisma.socialAccount.update({
        where: { id: existing.id },
        data: {
          accountName: channel.title,
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token ?? existing.refreshToken,
          accessTokenExpiry: expiresAt,
          scopes: tokens.scope ?? existing.scopes,
          isConnected: true,
        },
      });
    } else {
      await prisma.socialAccount.create({
        data: {
          userId,
          provider: "youtube",
          platformUserId: channel.channelId,
          accountName: channel.title,
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token ?? null,
          accessTokenExpiry: expiresAt,
          scopes: tokens.scope ?? "youtube.upload",
          isConnected: true,
        },
      });
    }

    return NextResponse.redirect(`${appBase}/dashboard/studio?yt_connected=1`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "oauth_failed";
    return NextResponse.redirect(`${appBase}/dashboard/studio?yt_error=${encodeURIComponent(msg)}`);
  }
}