import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptSocialToken } from "@/lib/social-account-crypto";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const ownerId = session?.user?.id;
    if (!ownerId) return NextResponse.json({ connected: false }, { status: 401 });
    const account = await prisma.socialAccount.findFirst({ where: { userId: ownerId, provider: "instagram", isConnected: true }, orderBy: { updatedAt: "desc" } });
    if (!account) return NextResponse.json({ connected: false });
    const token = decryptSocialToken(account.accessToken);
    if (!token) return NextResponse.json({ connected: false, reconnectRequired: true });
    const userId = account.platformUserId;

    const params = new URLSearchParams({
      fields: "id,username,name,profile_picture_url,followers_count,media_count",
      access_token: token,
    });

    const response = await fetch(
      `https://graph.facebook.com/v22.0/${encodeURIComponent(userId)}?${params.toString()}`,
      { cache: "no-store", signal: AbortSignal.timeout(10000) }
    );

    const data = await response.json();

    if (!response.ok || data.error) {
      console.error("Instagram account status check failed.", { status: response.status });

      return NextResponse.json(
        {
          connected: false,
          error: "Unable to fetch Instagram account",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      connected: true,
      platform: "instagram",
      accountId: data.id,
      channelName: data.name || data.username || "Instagram Account",
      username: data.username ? `@${data.username}` : null,
      avatarUrl: data.profile_picture_url ?? null,
      followers: Number(data.followers_count ?? 0),
      mediaCount: Number(data.media_count ?? 0),
    });
  } catch (error) {
    const isTimeout =
      error?.name === "TimeoutError" ||
      error?.name === "AbortError" ||
      error?.code === 23;

    const networkErrorCodes = [
      "ECONNRESET",
      "ENOTFOUND",
      "ETIMEDOUT",
      "EAI_AGAIN",
      "ECONNREFUSED",
    ];

    const isNetworkError =
      networkErrorCodes.includes(error?.cause?.code) ||
      networkErrorCodes.includes(error?.code);

    if (isTimeout || isNetworkError) {
      console.warn("Instagram status temporarily unavailable; retaining stored connection state.", {
        code: error?.cause?.code || error?.code || error?.name,
      });

      return NextResponse.json({
        connected: true,
        platform: "instagram",
        statusCheck: "temporarily_unavailable",
        message: "Instagram connection is saved, but Meta could not be reached.",
      }, { status: 200 });
    }

    console.error("Instagram status error:", error);
    return NextResponse.json(
      { connected: false, error: "Failed to check Instagram connection" },
      { status: 500 }
    );
  }
}

