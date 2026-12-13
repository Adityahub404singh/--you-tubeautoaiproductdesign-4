import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getYouTubeAccessToken,
  YouTubeTokenError,
} from "@/lib/youtube-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function fetchChannel(accessToken: string) {
  return fetch(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    }
  );
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;

    if (!userId) {
      return NextResponse.json(
        { connected: false, error: "Please log in first." },
        { status: 401 }
      );
    }

    let accessToken = await getYouTubeAccessToken(userId);
    let response = await fetchChannel(accessToken);

    // Recover once if Google rejects an otherwise unexpired access token.
    if (response.status === 401) {
      accessToken = await getYouTubeAccessToken(userId, true);
      response = await fetchChannel(accessToken);
    }

    if (response.status === 401 || response.status === 403) {
      return NextResponse.json({
        connected: false,
        reconnectRequired: response.status === 401,
        error: "YouTube authorization needs attention.",
      });
    }

    if (!response.ok) {
      console.error("[YOUTUBE STATUS] Channel request failed:", response.status);
      return NextResponse.json(
        { connected: false, error: "Unable to fetch YouTube channel details." },
        { status: 502 }
      );
    }

    const data = await response.json();
    const channel = data.items?.[0];

    if (!channel?.id) {
      return NextResponse.json({
        connected: true,
        hasChannel: false,
        platform: "youtube",
        channelId: "pending_channel",
        channelName: "Google Account Connected (Create YouTube Channel)",
        subscribers: 0,
        videoCount: 0,
      });
    }

    return NextResponse.json({
      connected: true,
      platform: "youtube",
      channelId: channel.id,
      channelName: channel.snippet?.title ?? "YouTube Channel",
      username: channel.snippet?.customUrl
        ? `@${channel.snippet.customUrl.replace(/^@/, "")}`
        : null,
      avatarUrl:
        channel.snippet?.thumbnails?.high?.url ??
        channel.snippet?.thumbnails?.default?.url ??
        null,
      subscribers: Number(channel.statistics?.subscriberCount ?? 0),
      videoCount: Number(channel.statistics?.videoCount ?? 0),
    });
  } catch (error) {
    if (error instanceof YouTubeTokenError) {
      if (error.code === "YOUTUBE_RECONNECT_REQUIRED") {
        return NextResponse.json({
          connected: false,
          reconnectRequired: true,
          error: error.message,
        });
      }

      if (error.code === "YOUTUBE_NOT_CONNECTED") {
        return NextResponse.json({ connected: false });
      }

      return NextResponse.json(
        { connected: false, error: error.message },
        { status: error.code === "UNAUTHORIZED" ? 401 : 500 }
      );
    }

    console.error(
      "[YOUTUBE STATUS ERROR]",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { connected: false, error: "Failed to check YouTube connection." },
      { status: 500 }
    );
  }
}
