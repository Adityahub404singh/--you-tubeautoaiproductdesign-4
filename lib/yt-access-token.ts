import { prisma } from "@/lib/prisma";

export interface GoogleTokenResponse {
  access_token: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
}

export interface YouTubeChannelInfo {
  channelId: string;
  title: string;
}

export function getGoogleOAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri =
    process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim() ||
    `${(process.env.NEXTAUTH_URL || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "")}/api/youtube/callback`;

  if (!clientId || !clientSecret) {
    throw new Error("Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET");
  }
  return { clientId, clientSecret, redirectUri };
}

export function buildGoogleYouTubeAuthUrl(state: string): string {
  const { clientId, redirectUri } = getGoogleOAuthConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    scope: [
      "https://www.googleapis.com/auth/youtube.upload",
      "https://www.googleapis.com/auth/youtube.readonly",
      "openid",
      "email",
      "profile",
    ].join(" "),
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeGoogleCodeForTokens(code: string): Promise<GoogleTokenResponse> {
  const { clientId, clientSecret, redirectUri } = getGoogleOAuthConfig();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google token exchange failed (${res.status}): ${await res.text()}`);
  return (await res.json()) as GoogleTokenResponse;
}

export async function refreshGoogleAccessToken(refreshToken: string): Promise<GoogleTokenResponse> {
  const { clientId, clientSecret } = getGoogleOAuthConfig();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google token refresh failed (${res.status}): ${await res.text()}`);
  return (await res.json()) as GoogleTokenResponse;
}

export async function fetchYouTubeChannelInfo(accessToken: string): Promise<YouTubeChannelInfo> {
  const res = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`YouTube channels lookup failed (${res.status}): ${await res.text()}`);
  const data = (await res.json()) as { items?: Array<{ id?: string; snippet?: { title?: string } }> };
  const first = data.items?.[0];
  if (!first?.id) throw new Error("No YouTube channel found for this Google account");
  return { channelId: first.id, title: first.snippet?.title || "YouTube Creator" };
}

export async function getValidYouTubeAccessToken(
  userId: string,
  forceRefresh = false
): Promise<string> {
  const account = await prisma.socialAccount.findFirst({
    where: { userId, provider: "youtube", isConnected: true },
    orderBy: { updatedAt: "desc" },
  });
  if (!account || !account.platformUserId || !account.accessToken) {
    throw new Error("YT_AUTH_MISSING: YouTube account is not connected or missing token.");
  }
  const expiryMs = account.accessTokenExpiry ? new Date(account.accessTokenExpiry).getTime() : 0;
  if (!forceRefresh && expiryMs && expiryMs - Date.now() >= 2 * 60 * 1000) {
    return account.accessToken;
  }
  if (!account.refreshToken) {
    throw new Error("YT_REFRESH_MISSING: Access token expired and no refreshToken is stored.");
  }
  const refreshed = await refreshGoogleAccessToken(account.refreshToken);
  const nextExpiry = new Date(Date.now() + (refreshed.expires_in ?? 3600) * 1000);
  await prisma.socialAccount.update({
    where: { id: account.id },
    data: {
      accessToken: refreshed.access_token,
      accessTokenExpiry: nextExpiry,
      scopes: refreshed.scope ?? account.scopes,
      isConnected: true,
    },
  });
  return refreshed.access_token;
}
