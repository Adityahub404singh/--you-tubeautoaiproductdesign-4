import { NextRequest, NextResponse } from "next/server";
import { claimNextJob, touchHeartbeat, workerKeyOk } from "@/lib/hypit-jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The home worker calls this every few seconds. It doubles as the "I am online" heartbeat.
export async function POST(request: NextRequest) {
  if (!workerKeyOk(request.headers.get("x-worker-key"))) {
    return NextResponse.json({ error: "Invalid worker key." }, { status: 401 });
  }
  try {
    await touchHeartbeat();
    const job = await claimNextJob();
    return NextResponse.json({ job });
  } catch (error) {
    console.error("[hypit/worker/claim]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Claim failed." }, { status: 500 });
  }
}