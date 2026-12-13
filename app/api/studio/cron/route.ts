import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { processDueStudioSchedules } from "@/lib/studio-orchestrator";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isSystemCall(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  if (!isSystemCall(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  try {
    const result = await processDueStudioSchedules();
    return NextResponse.json({ ok: true, mode: "system-cron", ...result });
  } catch (error) {
    console.error("[studio/cron] GET failed", error);
    return NextResponse.json({ error: "Scheduler failed. Check server logs." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      forceImmediate?: unknown;
      publishRecordIds?: unknown;
    };
    const forceImmediate = body.forceImmediate === true;
    const publishRecordIds = Array.isArray(body.publishRecordIds)
      ? body.publishRecordIds.filter((id): id is string => typeof id === "string" && id.length > 0)
      : [];

    if (isSystemCall(request)) {
      const result = await processDueStudioSchedules({ forceImmediate });
      return NextResponse.json({ ok: true, mode: "system-cron", ...result });
    }

    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const result = await processDueStudioSchedules({ userId, forceImmediate, publishRecordIds });
    return NextResponse.json({ ok: true, mode: "user-session", ...result });
  } catch (error) {
    console.error("[studio/cron] POST failed", error);
    return NextResponse.json({ error: "Scheduler failed. Please try again." }, { status: 500 });
  }
}