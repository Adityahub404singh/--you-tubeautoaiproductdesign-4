import { NextRequest, NextResponse } from "next/server";
import { markFailed, safeOwner, safeUuid, workerKeyOk } from "@/lib/hypit-jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!workerKeyOk(request.headers.get("x-worker-key"))) {
    return NextResponse.json({ error: "Invalid worker key." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { owner?: string; id?: string; message?: string };
  const owner = safeOwner(body.owner);
  const id = safeUuid(body.id);
  if (!owner || !id) return NextResponse.json({ error: "Bad job reference." }, { status: 400 });
  await markFailed(owner, id, String(body.message || "").slice(0, 600));
  return NextResponse.json({ ok: true });
}