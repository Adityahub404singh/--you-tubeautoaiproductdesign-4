import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { sendYouTubeAutoEmail } from "@/lib/email/review-notify";

export async function POST(req: NextRequest) {
  try {
    const body: unknown = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const { name, email, password, phone } = body as Record<string, unknown>;
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      (phone !== undefined && typeof phone !== "string") ||
      name.trim().length < 1 ||
      name.length > 120 ||
      password.length < 8 ||
      password.length > 256 ||
      email.length > 254
    ) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json({ error: "Invalid email address" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existing) {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        email: cleanEmail,
        name: name.trim(),
        phone: phone || "",
        password: hashedPassword,
        role: "user",
        plan: "free",
        hasCompletedSetup: false,
        freeVideosUsed: 0,
        paidVideoCredits: 0,
      },
    });

    void sendYouTubeAutoEmail({
      to: newUser.email,
      template: "welcome",
      userName: newUser.name || "Creator",
    }).catch(() => undefined);

    return NextResponse.json({
      success: true,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        phone: newUser.phone || "",
        role: newUser.role,
        plan: newUser.plan,
        hasCompletedSetup: false,
        freeVideosUsed: 0,
        paidVideoCredits: 0,
      },
    });
  } catch {
    console.error("Signup failed.");
    return NextResponse.json({ error: "Unable to create account." }, { status: 500 });
  }
}