import { prisma } from "@/lib/prisma";
import { decryptSocialToken, encryptSocialToken } from "@/lib/social-account-crypto";

type RefreshTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  error?: string;
  error_description?: string;
};

export class YouTubeTokenError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "YouTubeTokenError";
    this.code = code;
  }
}

export async function refreshAccessToken(refreshToken: string) {
  const clientId = (
    process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID || ""
  ).trim();

  const clientSecret = (
    process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET || ""
  ).trim();

  if (!clientId || !clientSecret) {
    throw new YouTubeTokenError(
      "YOUTUBE_OAUTH_CONFIG_MISSING",
      "Google/YouTube OAuth credentials are missing."
    );
  }

  if (!refreshToken?.trim()) {
    throw new YouTubeTokenError(
      "YOUTUBE_RECONNECT_REQUIRED",
      "YouTube authorization must be renewed."
    );
  }

  let response: Response;

  try {
    response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new YouTubeTokenError(
      "YOUTUBE_OAUTH_NETWORK_ERROR",
      "Could not reach Google's token service. Please retry."
    );
  }

  const data = (await response.json().catch(() => ({}))) as RefreshTokenResponse;

  if (!response.ok || !data.access_token) {
    if (data.error === "invalid_grant") {
      throw new YouTubeTokenError(
        "YOUTUBE_RECONNECT_REQUIRED",
        "YouTube authorization has expired or been revoked. Reconnect your YouTube account."
      );
    }

    console.error("[YOUTUBE TOKEN REFRESH FAILED]", {
      status: response.status,
      error: data.error || "unknown_error",
    });

    throw new YouTubeTokenError(
      "YOUTUBE_TOKEN_REFRESH_FAILED",
      "Google could not refresh the YouTube access token."
    );
  }

  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_in: Number(data.expires_in || 3600),
  };
}

export async function getYouTubeAccessToken(
  userId: string,
  forceRefresh = false
): Promise<string> {
  if (!userId) {
    throw new YouTubeTokenError(
      "UNAUTHORIZED",
      "Please log in first."
    );
  }

  const account = await prisma.socialAccount.findFirst({
    where: {
      userId,
      provider: "youtube",
      isConnected: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  if (!account) {
    throw new YouTubeTokenError(
      "YOUTUBE_NOT_CONNECTED",
      "Connect your YouTube account first."
    );
  }

  const expiry = account.accessTokenExpiry?.getTime() ?? 0;
  const tokenIsFresh = expiry > Date.now() + 120000;

  if (!forceRefresh && tokenIsFresh) {
    try {
      return decryptSocialToken(account.accessToken);
    } catch {
      if (!account.refreshToken) {
        throw new YouTubeTokenError(
          "YOUTUBE_TOKEN_DECRYPT_FAILED",
          "Stored YouTube credentials cannot be decrypted. Check the existing encryption key."
        );
      }
      // Attempt recovery through the stored refresh token.
    }
  }

  if (!account.refreshToken) {
    throw new YouTubeTokenError(
      "YOUTUBE_RECONNECT_REQUIRED",
      "YouTube authorization must be renewed."
    );
  }

  let refreshToken: string;

  try {
    refreshToken = decryptSocialToken(account.refreshToken);
  } catch {
    throw new YouTubeTokenError(
      "YOUTUBE_TOKEN_DECRYPT_FAILED",
      "Stored YouTube refresh credentials cannot be decrypted. Check the existing encryption key."
    );
  }

  const refreshed = await refreshAccessToken(refreshToken);
  const nextExpiry = new Date(
    Date.now() + refreshed.expires_in * 1000
  );

  await prisma.socialAccount.update({
    where: { id: account.id },
    data: {
      accessToken: encryptSocialToken(refreshed.access_token),
      accessTokenExpiry: nextExpiry,
      ...(refreshed.refresh_token
        ? { refreshToken: encryptSocialToken(refreshed.refresh_token) }
        : {}),
      isConnected: true,
    },
  });

  return refreshed.access_token;
}
