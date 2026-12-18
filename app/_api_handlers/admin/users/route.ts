import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const ALLOWED_PLANS = new Set(["free", "starter", "creator", "pro", "business"]);
const ALLOWED_ROLES = new Set(["user", "admin"]);

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const userId = typeof body?.userId === "string" ? body.userId.trim() : "";
    const plan = typeof body?.plan === "string" ? body.plan.trim().toLowerCase() : undefined;
    const role = typeof body?.role === "string" ? body.role.trim().toLowerCase() : undefined;

    if (!userId) {
      return NextResponse.json({ ok: false, error: "userId is required" }, { status: 400 });
    }
    if (plan !== undefined && !ALLOWED_PLANS.has(plan)) {
      return NextResponse.json({ ok: false, error: "Invalid plan tier" }, { status: 400 });
    }
    if (role !== undefined && !ALLOWED_ROLES.has(role)) {
      return NextResponse.json({ ok: false, error: "Invalid role" }, { status: 400 });
    }
    if (plan === undefined && role === undefined) {
      return NextResponse.json({ ok: false, error: "Nothing to update" }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(plan !== undefined ? { plan } : {}),
        ...(role !== undefined ? { role } : {}),
      },
      select: { id: true, email: true, name: true, plan: true, role: true },
    });

    return NextResponse.json({ ok: true, user: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to update user" },
      { status: 500 }
    );
  }
}
