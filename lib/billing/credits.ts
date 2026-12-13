import { prisma } from "@/lib/prisma";

const FREE_MONTHLY_LIMIT = 2;

export async function reserveCredits(params: {
  userId: string;
  creditsRequired: number;
  description: string;
}) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: params.userId },
      select: { id: true, plan: true, freeVideosUsed: true, paidVideoCredits: true },
    });

    if (!user) throw new Error("USER_NOT_FOUND");

    if (user.plan === "free" && user.freeVideosUsed < FREE_MONTHLY_LIMIT && params.creditsRequired <= 1) {
      await tx.user.update({
        where: { id: user.id },
        data: { freeVideosUsed: { increment: 1 } },
      });
      await tx.creditLedger.create({
        data: {
          userId: user.id,
          amount: 0,
          type: "free_tier_usage",
          description: params.description,
        },
      });
      return { source: "free_tier" as const, deducted: 0 };
    }

    if (user.paidVideoCredits < params.creditsRequired) {
      throw new Error("INSUFFICIENT_CREDITS");
    }

    await tx.user.update({
      where: { id: user.id },
      data: { paidVideoCredits: { decrement: params.creditsRequired } },
    });

    await tx.creditLedger.create({
      data: {
        userId: user.id,
        amount: -params.creditsRequired,
        type: "debit",
        description: params.description,
      },
    });

    if (user.paidVideoCredits - params.creditsRequired <= 2) {
      await tx.notification.create({
        data: {
          userId: user.id,
          type: "credits_low",
          title: "Video credits running low",
          message: "Your remaining credits are low. Top up to keep Autopilot active.",
          link: "/dashboard/billing",
        },
      });
    }

    return { source: "paid_credits" as const, deducted: params.creditsRequired };
  });
}

export async function refundCredits(params: {
  userId: string;
  source: "free_tier" | "paid_credits";
  amount: number;
  reason: string;
}) {
  return prisma.$transaction(async (tx) => {
    if (params.source === "free_tier") {
      await tx.user.update({
        where: { id: params.userId },
        data: { freeVideosUsed: { decrement: 1 } },
      });
    } else if (params.amount > 0) {
      await tx.user.update({
        where: { id: params.userId },
        data: { paidVideoCredits: { increment: params.amount } },
      });
    }

    await tx.creditLedger.create({
      data: {
        userId: params.userId,
        amount: params.amount,
        type: "refund",
        description: `Refund: ${params.reason}`,
      },
    });
  });
}