import { prisma } from "@/lib/prisma";
import { decryptSocialToken, encryptSocialToken } from "@/lib/social-account-crypto";

/**
 * Shared copy of the token logic used by app/_api_handlers/hypit/auto-clip/route.ts.
 * Returns a valid YouTube access token (refreshing it when expired), or null.
 */
export async function getValidYouTubeAccessToken(userId: string, forceRefresh = false): Promise<string | null> {
  const unwrapToken = (raw: string | null | undefined): string => {
    if (!raw) return "";
    if (raw.startsWith("v1:")) {
      const dec = decryptSocialToken(raw);
      return dec || "";
    }
    return raw;
  };

  const account = await prisma.socialAccount.findFirst({
    where: { userId, provider: "youtube", isConnected: true },
    orderBy: { id: "desc" },
  });

  const refreshToken = unwrapToken(account?.refreshToken) || null;
  const currentAccessToken = unwrapToken(account?.accessToken) || null;
  const expiryMs = account?.accessTokenExpiry ? account.accessTokenExpiry.getTime() : 0;
  const isExpired = !expiryMs || expiryMs < Date.now() + 60 * 1000;

  if (!forceRefresh && !isExpired && currentAccessToken) {
    return currentAccessToken;
  }

  const clientId = (process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET || "").trim();

  if (refreshToken && clientId && clientSecret) {
    try {
      const resp = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: "refresh_token",
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { access_token?: string; expires_in?: number };
        if (data.access_token) {
          const nextExpiry = new Date(Date.now() + (Number(data.expires_in) || 3500) * 1000);
          if (account) {
            let storedAccess = data.access_token;
            try { storedAccess = encryptSocialToken(data.access_token); } catch {}
            await prisma.socialAccount.update({
              where: { id: account.id },
              data: { accessToken: storedAccess, accessTokenExpiry: nextExpiry },
            }).catch(() => {});
          }
          return data.access_token;
        }
      }
    } catch {}
  }

  return !forceRefresh ? currentAccessToken : null;
}
