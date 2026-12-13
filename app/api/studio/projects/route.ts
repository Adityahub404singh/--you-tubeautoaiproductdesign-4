import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProjectSchema } from "@/lib/contracts/studio";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  try {
    const projectId = request.nextUrl.searchParams.get("projectId");
    if (projectId) {
      const project = await prisma.project.findFirst({
        where: { id: projectId, userId },
      });
      if (!project) {
        return NextResponse.json({ error: "Project not found." }, { status: 404 });
      }
      return NextResponse.json({ project });
    }

    const projects = await prisma.project.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ projects });
  } catch {
    return NextResponse.json(
      { error: "Studio database schema is unavailable; apply the additive Studio migration first." },
      { status: 503 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const sessionUser = session?.user as { id?: string; email?: string | null; name?: string | null } | undefined;
  const userId = sessionUser?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const rawBody = await request.json().catch(() => null);
  const parsed = ProjectSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid project fields.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const email = sessionUser?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json(
        { errorCategory: "session_email_missing", error: "Your account session is missing an email. Sign in again and retry." },
        { status: 401 }
      );
    }

    const userData = { id: userId, email, name: sessionUser?.name?.trim() || email };
    await prisma.user.upsert({
      where: { id: userId },
      create: userData,
      update: { email, name: userData.name },
    });

    const category = await prisma.category.findUnique({
      where: { id: parsed.data.categoryId },
      select: { id: true },
    });
    if (!category) {
      return NextResponse.json(
        { errorCategory: "catalog_category_missing", error: `Category '${parsed.data.categoryId}' is not seeded. Run the idempotent Studio catalog seed.` },
        { status: 409 }
      );
    }

    const subcategory = await prisma.subcategory.findUnique({
      where: { id: parsed.data.subcategoryId },
      select: { id: true, categoryId: true },
    });
    if (!subcategory || subcategory.categoryId !== parsed.data.categoryId) {
      return NextResponse.json(
        { errorCategory: "catalog_subcategory_missing", error: `Subcategory '${parsed.data.subcategoryId}' is missing or belongs to another category.` },
        { status: 409 }
      );
    }

    const existingId = typeof rawBody?.id === "string" && rawBody.id.trim() ? rawBody.id.trim() : null;
    if (existingId) {
      const owned = await prisma.project.findFirst({ where: { id: existingId, userId }, select: { id: true } });
      if (owned) {
        const updated = await prisma.project.update({
          where: { id: existingId },
          data: {
            topic: parsed.data.topic,
            title: parsed.data.topic,
            categoryId: parsed.data.categoryId,
            subcategoryId: parsed.data.subcategoryId,
            language: parsed.data.language,
            targetDurationSec: parsed.data.targetDurationSec,
            formatPresetId: parsed.data.formatPresetId,
            status: parsed.data.status,
            settingsJson: JSON.stringify(parsed.data.settings),
          },
        });
        return NextResponse.json({ project: updated, updated: true }, { status: 200 });
      }
    }

    const project = await prisma.project.create({
      data: {
        userId,
        topic: parsed.data.topic,
        title: parsed.data.topic,
        categoryId: parsed.data.categoryId,
        subcategoryId: parsed.data.subcategoryId,
        language: parsed.data.language,
        targetDurationSec: parsed.data.targetDurationSec,
        formatPresetId: parsed.data.formatPresetId,
        status: parsed.data.status,
        settingsJson: JSON.stringify(parsed.data.settings),
      },
    });
    return NextResponse.json({ project }, { status: 201 });
  } catch (cause) {
    const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code) : "unknown";
    console.error("Studio project save failed", { cause: code });
    const errorCategory =
      code === "P2002"
        ? "user_email_conflict"
        : code === "P2021"
        ? "database_schema_missing"
        : code === "P2003"
        ? "project_relation_missing"
        : "database_unavailable";
    const error =
      errorCategory === "database_schema_missing"
        ? "Studio database tables are missing; run the approved additive schema update."
        : errorCategory === "project_relation_missing"
        ? "The selected Studio category or subcategory is not available in the database."
        : errorCategory === "user_email_conflict"
        ? "The account email is linked to a different user record. Sign out and back in."
        : "The Studio database could not save this project.";
    return NextResponse.json({ errorCategory, cause: code, error }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const projectId = request.nextUrl.searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json({ error: "projectId query parameter is required." }, { status: 400 });
  }

  try {
    const existing = await prisma.project.findFirst({
      where: { id: projectId, userId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }
    await prisma.project.delete({ where: { id: projectId } });
    return NextResponse.json({ deleted: true, projectId });
  } catch {
    return NextResponse.json({ error: "Unable to delete Studio project." }, { status: 503 });
  }
}