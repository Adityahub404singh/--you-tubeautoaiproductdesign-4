import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const incidentId = typeof body?.incidentId === "string" ? body.incidentId.trim() : "";
    const status = body?.status === "resolved" ? "resolved" : "open";
    const reconnectPlatform = Boolean(body?.reconnectPlatform);

    if (!incidentId) {
      return NextResponse.json({ ok: false, error: "incidentId is required" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const incident = await tx.incident.update({
        where: { id: incidentId },
        data: {
          status,
          autopilotPaused: status === "open",
        },
      });

      if (status === "resolved" && reconnectPlatform && incident.userId) {
        await tx.socialAccount.updateMany({
          where: { userId: incident.userId, provider: incident.platform },
          data: { isConnected: true },
        });
      }

      return incident;
    });

    return NextResponse.json({ ok: true, incident: result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to update incident" },
      { status: 500 }
    );
  }
}
