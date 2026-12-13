import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function GET() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role;

  if (role !== "admin") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const configured = {
    DATABASE_URL: Boolean(process.env.DATABASE_URL),
    NEXTAUTH_SECRET: Boolean(process.env.NEXTAUTH_SECRET),
    GOOGLE_OAUTH: Boolean(process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID),
    GROQ: Boolean(process.env.GROQ_API_KEY),
    FFMPEG_PATH: Boolean(process.env.FFMPEG_PATH),
  };

  return NextResponse.json({ configured });
}
