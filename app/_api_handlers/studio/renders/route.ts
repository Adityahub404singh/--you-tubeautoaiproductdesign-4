import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createRenderQueue } from "@/lib/render-queue.mjs";
import { resolveProductionEngine } from "@/lib/ai/production-engines";
import { reserveCredits, refundCredits } from "@/lib/billing/credits";
import { getQueue, rowToJob } from "@/lib/studio-queue";


export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const jobId = request.nextUrl.searchParams.get("jobId");
    if (jobId) {
      const job = await prisma.renderJob.findFirst({ where: { id: jobId, userId } });
      return job ? NextResponse.json({ job: rowToJob(job) }) : NextResponse.json({ error: "Render job not found." }, { status: 404 });
    }
    const jobs = await prisma.renderJob.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 100 });
    return NextResponse.json({ jobs: jobs.map(rowToJob) });
  } catch { return NextResponse.json({ error: "Render history is unavailable until the additive Studio migration is applied." }, { status: 503 }); }
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.projectId !== "string" || !body.payload || typeof body.payload !== "object" || Array.isArray(body.payload)) return NextResponse.json({ error: "projectId and render payload are required." }, { status: 400 });
  if (Buffer.byteLength(JSON.stringify(body.payload), "utf8") > 2 * 1024 * 1024) return NextResponse.json({ error: "Render payload exceeds 2 MB." }, { status: 413 });
  try {
    const project = await prisma.project.findFirst({ where: { id: body.projectId, userId }, select: { id: true, title: true, categoryId: true, subcategoryId: true } });
    if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

    const enginePlan = resolveProductionEngine(project.categoryId, project.subcategoryId);
    let creditReservation: { source: "free_tier" | "paid_credits"; deducted: number };
    try {
      creditReservation = await reserveCredits({
        userId,
        creditsRequired: enginePlan.creditCost,
        description: `Studio render: ${project.title || project.id} (${enginePlan.engineId})`,
      });
    } catch (err: unknown) {
      const code = err instanceof Error ? err.message : "CREDIT_ERROR";
      if (code !== "INSUFFICIENT_CREDITS") console.error("[RENDER CREDIT ERROR]", err);
      return NextResponse.json(
        { error: code === "INSUFFICIENT_CREDITS" ? "Not enough video credits. Please top up." : "Credit check failed. See server log." },
        { status: code === "INSUFFICIENT_CREDITS" ? 402 : 500 }
      );
    }

    const enrichedPayload = {
      ...body.payload,
      strictNoSlideshowFallback: enginePlan.strictNoSlideshowFallback,
      productionEngineId: enginePlan.engineId,
      creditReservation,
    };

    const job = await getQueue().submit({ projectId: project.id, userId, payload: enrichedPayload });
    return NextResponse.json({ job, enginePlan }, { status: 202 });
  } catch { return NextResponse.json({ error: "Render jobs are unavailable until the additive Studio migration is applied." }, { status: 503 }); }
}