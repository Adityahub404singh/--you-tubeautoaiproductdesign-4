import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getQueue, rowToJob } from "@/lib/studio-queue";
import {
  extractJobOutputUrl,
  recordRenderFailure,
  syncCompletedRenderToPublishRecord,
} from "@/lib/studio-orchestrator";
import { friendlyRenderError } from "@/lib/studio-schedule-utils";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { jobId } = await context.params;
  if (!jobId || typeof jobId !== "string") {
    return NextResponse.json({ error: "Invalid render job ID." }, { status: 400 });
  }

  const queue = getQueue();
  let job = await queue.get(jobId);

  if (!job) {
    const row = await prisma.renderJob.findFirst({ where: { id: jobId, userId } });
    if (!row) {
      return NextResponse.json({ error: "Render job not found." }, { status: 404 });
    }
    job = rowToJob(row);
  }

  if (job.userId && job.userId !== userId) {
    return NextResponse.json({ error: "Render job not found." }, { status: 404 });
  }

  const status = String(job.status);
  const errorCode = job.errorCode ? String(job.errorCode) : null;
  const jobRecord = job as unknown as { outputUrl?: unknown; videoUrl?: unknown };
  const fallbackUrl =
    (typeof jobRecord.outputUrl === "string" && jobRecord.outputUrl.trim()) ||
    (typeof jobRecord.videoUrl === "string" && jobRecord.videoUrl.trim()) ||
    null;
  const outputUrl = extractJobOutputUrl(job) || fallbackUrl;

  if (status === "completed" && outputUrl) {
    await syncCompletedRenderToPublishRecord({
      projectId: job.projectId,
      userId,
      videoUrl: outputUrl,
    }).catch(() => undefined);
  }

  if (status === "failed" || status === "retryable") {
    await recordRenderFailure({
      projectId: job.projectId,
      userId,
      jobId,
      code: errorCode,
      status,
    }).catch(() => undefined);
  }

  return NextResponse.json({
    job: {
      ...job,
      outputUrl,
      videoUrl: outputUrl,
      errorCode,
      errorMessage:
        status === "failed" || status === "retryable" ? friendlyRenderError(errorCode) : null,
    },
  });
}