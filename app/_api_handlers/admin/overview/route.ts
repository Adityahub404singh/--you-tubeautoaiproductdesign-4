import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type PaymentRow = {
  amount?: number | string | null;
  status?: string | null;
  currency?: string | null;
};

type IncidentRow = {
  id: string;
  platform: string;
  type: string;
  severity: string;
  status: string;
  autopilotPaused: boolean;
  details: string;
  createdAt: Date | string;
};

export async function GET() {
  try {
    const db = prisma as unknown as {
      payment?: {
        findMany: (args: Record<string, unknown>) => Promise<PaymentRow[]>;
      };
    };

    const paymentsPromise: Promise<PaymentRow[]> = db.payment
      ? db.payment
          .findMany({
            where: { status: { in: ["paid", "captured", "completed"] } },
            select: { amount: true, status: true, currency: true },
            take: 1000,
          })
          .catch(() => [])
      : Promise.resolve([]);

    const incidentsPromise: Promise<IncidentRow[]> = prisma.incident
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          platform: true,
          type: true,
          severity: true,
          status: true,
          autopilotPaused: true,
          details: true,
          createdAt: true,
        },
      })
      .catch((): IncidentRow[] => []);

    const [users, videos, socialAccounts, incidents, payments] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          plan: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 250,
      }),
      prisma.video.findMany({
        select: {
          id: true,
          title: true,
          status: true,
          userId: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
      prisma.socialAccount.findMany({
        select: {
          id: true,
          provider: true,
          accountName: true,
          isConnected: true,
          userId: true,
          user: { select: { email: true } },
        },
        orderBy: { id: "desc" },
      }),
      incidentsPromise,
      paymentsPromise,
    ]);

    const statusCounts: Record<string, number> = {};
    const videoCountByUser: Record<string, number> = {};
    for (const v of videos) {
      statusCounts[v.status] = (statusCounts[v.status] || 0) + 1;
      if (v.userId) {
        videoCountByUser[v.userId] = (videoCountByUser[v.userId] || 0) + 1;
      }
    }

    const planCounts: Record<string, number> = {};
    for (const u of users) {
      const tier = (u.plan || "free").toLowerCase();
      planCounts[tier] = (planCounts[tier] || 0) + 1;
    }

    const revenueInr = payments.reduce((sum: number, p: PaymentRow) => {
      const rawAmt = typeof p.amount === "number" ? p.amount : Number(p.amount ?? 0);
      const amt = Number.isFinite(rawAmt) ? rawAmt : 0;
      return sum + (amt >= 10000 ? Math.round(amt / 100) : amt);
    }, 0);

    const connectedYouTube = socialAccounts.filter(
      (a) => a.provider === "youtube" && a.isConnected
    ).length;
    const connectedInstagram = socialAccounts.filter(
      (a) => a.provider === "instagram" && a.isConnected
    ).length;
    const openIncidents = incidents.filter((i) => i.status === "open").length;
    const pausedPlatforms = incidents.filter(
      (i) => i.autopilotPaused && i.status === "open"
    ).length;
    const pendingApprovals = statusCounts["pending_review"] || 0;
    const publishedVideos = statusCounts["published"] || 0;
    const failedVideos =
      (statusCounts["failed"] || 0) + (statusCounts["publish_failed"] || 0);
    const avgVideosPerUser =
      users.length > 0 ? Number((videos.length / users.length).toFixed(2)) : 0;

    return NextResponse.json({
      ok: true,
      generatedAt: new Date().toISOString(),
      summary: {
        totalUsers: users.length,
        totalVideos: videos.length,
        pendingApprovals,
        publishedVideos,
        failedVideos,
        connectedYouTube,
        connectedInstagram,
        openIncidents,
        pausedPlatforms,
        revenueInr,
        avgVideosPerUser,
      },
      planCounts,
      statusCounts,
      videoCountByUser,
      users,
      videos: videos.slice(0, 100),
      socialAccounts,
      incidents,
      emailConfigured: Boolean(process.env.RESEND_API_KEY),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Admin overview failed",
      },
      { status: 500 }
    );
  }
}