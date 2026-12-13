import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canTransitionPublishState } from "@/lib/publishing-state.mjs";

export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try { return NextResponse.json({ records: await prisma.publishRecord.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: 100 }) }); }
  catch { return NextResponse.json({ error: "Publishing history is unavailable until the additive Studio migration is applied." }, { status: 503 }); }
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.projectId !== "string" || !["youtube", "instagram"].includes(body.platform) || typeof body.videoUrl !== "string") return NextResponse.json({ error: "Project, supported platform, and video URL are required." }, { status: 400 });
  try {
    const project = await prisma.project.findFirst({ where: { id: body.projectId, userId }, select: { id: true } });
    if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
    const record = await prisma.publishRecord.create({ data: { userId, projectId: project.id, platform: body.platform, state: "draft", userApproved: false, metadataJson: JSON.stringify({ videoUrl: body.videoUrl, title: body.title, description: body.description, caption: body.caption, tags: body.tags }) } });
    return NextResponse.json({ record }, { status: 201 });
  } catch { return NextResponse.json({ error: "Publishing records are unavailable until the additive Studio migration is applied." }, { status: 503 }); }
}

export async function PATCH(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.id !== "string" || !["preview", "approve", "schedule", "retry"].includes(body.action)) return NextResponse.json({ error: "Publish record and valid action are required." }, { status: 400 });
  try {
    const openCritical = await prisma.incident.findFirst({ where: { userId, status: "open", severity: "critical" }, select: { id: true, details: true } });
    if (openCritical && ["approve", "schedule"].includes(body.action)) {
      return NextResponse.json({ error: `Publishing paused due to active safety incident: ${openCritical.details}` }, { status: 403 });
    }
    const record = await prisma.publishRecord.findFirst({ where: { id: body.id, userId } });
    if (!record) return NextResponse.json({ error: "Publish record not found." }, { status: 404 });
    const nextState = body.action === "approve" ? "approved" : body.action === "schedule" ? "scheduled" : body.action === "retry" ? "approved" : "preview";
    if (body.action === "approve" && record.state !== "preview") return NextResponse.json({ error: "Preview the draft before approving it." }, { status: 409 });
    if (body.action === "schedule" && (!record.userApproved || !body.scheduledAt || !Number.isFinite(Date.parse(body.scheduledAt)) || Date.parse(body.scheduledAt) <= Date.now())) return NextResponse.json({ error: "An approved record and future schedule time are required." }, { status: 409 });
    if (!canTransitionPublishState(record.state, nextState)) return NextResponse.json({ error: "Invalid publishing state transition." }, { status: 409 });
    const updated = await prisma.publishRecord.update({ where: { id: record.id }, data: { state: nextState, userApproved: body.action === "approve" || body.action === "retry" ? true : record.userApproved, approvedById: body.action === "approve" ? userId : record.approvedById, approvedAt: body.action === "approve" ? new Date() : record.approvedAt, scheduledAt: body.action === "schedule" ? new Date(body.scheduledAt) : record.scheduledAt, retryCount: body.action === "retry" ? { increment: 1 } : undefined } });
    return NextResponse.json({ record: updated });
  } catch { return NextResponse.json({ error: "Publishing state could not be saved." }, { status: 503 }); }
}
