import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import catalog from "@/data/studio-catalog.json";

export const runtime = "nodejs";

// Idempotently sync the bundled studio catalog into the database. This repairs
// fresh/empty databases without requiring a separate manual seed command.
async function ensureStudioCatalog() {
  for (const item of catalog.categories || []) {
    await prisma.category.upsert({
      where: { id: item.id },
      create: {
        id: item.id,
        name: item.name,
        version: item.version || 1,
        displayOrder: Number.isFinite(item.order) ? item.order : 0,
        facelessDefault: Boolean(item.facelessDefault),
        configJson: JSON.stringify(item),
        isActive: true,
      },
      update: {
        name: item.name,
        version: item.version || 1,
        displayOrder: Number.isFinite(item.order) ? item.order : 0,
        facelessDefault: Boolean(item.facelessDefault),
        configJson: JSON.stringify(item),
        isActive: true,
      },
    });
  }

  for (const item of catalog.subcategories || []) {
    await prisma.subcategory.upsert({
      where: { id: item.id },
      create: {
        id: item.id,
        categoryId: item.categoryId,
        name: item.name,
        version: item.version || 1,
        displayOrder: Number.isFinite(item.order) ? item.order : 0,
        faceless: Boolean(item.faceless),
        scriptTemplate: item.scriptTemplate || "",
        hookTypesJson: JSON.stringify(item.hookTypes || []),
        sceneRulesJson: JSON.stringify(item.sceneRules || {}),
        visualStyleGuide: item.visualStyleGuide || "",
        defaultVoiceStyle: item.defaultVoiceStyle || "natural",
        captionPreset: item.captionPreset || "minimal",
        musicCategory: item.musicCategory || "ambient",
        thumbnailThemeJson: JSON.stringify(item.thumbnailTheme || {}),
        visualEnginesJson: JSON.stringify(item.visualEngines || []),
        legacyEngine: item.legacyEngine || "cinematic",
        freeModeNote: item.freeModeNote || "",
        isActive: true,
      },
      update: {
        categoryId: item.categoryId,
        name: item.name,
        version: item.version || 1,
        displayOrder: Number.isFinite(item.order) ? item.order : 0,
        faceless: Boolean(item.faceless),
        scriptTemplate: item.scriptTemplate || "",
        hookTypesJson: JSON.stringify(item.hookTypes || []),
        sceneRulesJson: JSON.stringify(item.sceneRules || {}),
        visualStyleGuide: item.visualStyleGuide || "",
        defaultVoiceStyle: item.defaultVoiceStyle || "natural",
        captionPreset: item.captionPreset || "minimal",
        musicCategory: item.musicCategory || "ambient",
        thumbnailThemeJson: JSON.stringify(item.thumbnailTheme || {}),
        visualEnginesJson: JSON.stringify(item.visualEngines || []),
        legacyEngine: item.legacyEngine || "cinematic",
        freeModeNote: item.freeModeNote || "",
        isActive: true,
      },
    });
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

    const serverUser = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if ((serverUser?.role || "user") !== "admin") {
      return NextResponse.json({ error: "Admin approval is required." }, { status: 403 });
    }

    const body = await request.json();
    const videoUrl = typeof body.videoUrl === "string" ? body.videoUrl.trim() : "";
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 180) : "Untitled video";
    if (!videoUrl || !(videoUrl.startsWith("/storage/videos/") || /^https:\/\//i.test(videoUrl))) {
      return NextResponse.json({ error: "A valid local video path or HTTPS Cloudinary URL is required." }, { status: 400 });
    }

    await ensureStudioCatalog();

    const aliases = catalog.aliases || {};
    const requestedCategory = typeof body.category === "string" ? body.category.trim() : "";
    const requestedSubcategory = typeof body.subcategory === "string" ? body.subcategory.trim() : "";
    const normalizedCategory = requestedCategory.toLowerCase().replace(/[^a-z0-9]/g, "");
    const aliasedSubcategoryId = aliases[normalizedCategory] || aliases[requestedCategory] || null;
    const subcategoryCandidates = [requestedSubcategory, aliasedSubcategoryId].filter(Boolean);

    let subcategory = null;
    for (const candidate of subcategoryCandidates) {
      subcategory = await prisma.subcategory.findFirst({
        where: { isActive: true, OR: [{ id: candidate }, { name: candidate }] },
      });
      if (subcategory) break;
    }

    let category = subcategory
      ? await prisma.category.findUnique({ where: { id: subcategory.categoryId } })
      : null;
    if (!category && requestedCategory) {
      category = await prisma.category.findFirst({
        where: { isActive: true, OR: [{ id: requestedCategory }, { name: requestedCategory }] },
      });
    }
    category ||= await prisma.category.findFirst({ where: { isActive: true }, orderBy: { displayOrder: "asc" } });
    if (!category) {
      return NextResponse.json({ error: "Studio catalog sync completed but no active category could be loaded." }, { status: 503 });
    }

    if (!subcategory || subcategory.categoryId !== category.id) {
      subcategory = await prisma.subcategory.findFirst({
        where: { categoryId: category.id, isActive: true },
        orderBy: { displayOrder: "asc" },
      });
    }
    if (!subcategory) {
      return NextResponse.json({ error: "Studio catalog sync completed but no active subcategory could be loaded." }, { status: 503 });
    }

    const project = await prisma.project.create({
      data: {
        userId,
        title,
        topic: title,
        categoryId: category.id,
        subcategoryId: subcategory.id,
        language: typeof body.language === "string" ? body.language.slice(0, 20) : "unknown",
        status: "ready",
        settingsJson: JSON.stringify({ source: "admin-video-approval", localVideoId: String(body.videoId || "") }),
      },
      select: { id: true },
    });

    const record = await prisma.publishRecord.create({
      data: {
        projectId: project.id,
        userId,
        platform: "instagram",
        state: "approved",
        userApproved: true,
        approvedById: userId,
        approvedAt: new Date(),
        metadataJson: JSON.stringify({
          videoUrl,
          title,
          localVideoId: String(body.videoId || ""),
          approvalSource: "explicit-admin-confirmation",
        }),
      },
      select: { id: true },
    });

    return NextResponse.json({ success: true, publishRecordId: record.id, projectId: project.id });
  } catch (error) {
    console.error("Instagram publish draft preparation failed:", error?.message || error);
    return NextResponse.json({ error: "Could not create the approved Instagram publishing record." }, { status: 500 });
  }
}
