
import { NextResponse } from "next/server";
import { randomBytes, createHmac } from "crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { searchParams, origin } = new URL(request.url);
  const action = searchParams.get("action");

  if (action !== "connect") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const appId = process.env.INSTAGRAM_APP_ID;
  const appUrl = (
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    origin
  ).replace(/\/+$/, "");

  if (!appId) {
    return NextResponse.json(
      { error: "Missing INSTAGRAM_APP_ID" },
      { status: 500 }
    );
  }

  const redirectUri =
    process.env.INSTAGRAM_REDIRECT_URI ||
    `${appUrl}/api/auth/instagram/callback`;

  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) return NextResponse.json({ error: "Instagram OAuth state cannot be secured." }, { status: 503 });
  const nonce = randomBytes(32).toString("hex");
  const signature = createHmac("sha256", secret).update(`${nonce}.${userId}`).digest("hex");
  const state = `${nonce}.${userId}.${signature}`;

  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    scope:
      "instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement",
    response_type: "code",
    state,
  });

  const response = NextResponse.redirect(
    `https://www.facebook.com/v22.0/dialog/oauth?${params.toString()}`
  );

  response.cookies.set("ig_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  return response;
}
