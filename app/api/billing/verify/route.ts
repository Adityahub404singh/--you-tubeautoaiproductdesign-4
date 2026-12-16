import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { BillingCycle, PlanTier } from "@/lib/monetization/plans";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const tier = (body.tier === "AGENCY" ? "AGENCY" : "PRO") as PlanTier;
    const cycle = (body.cycle === "yearly" ? "yearly" : "monthly") as BillingCycle;
    const orderId = String(body.razorpay_order_id || body.orderId || "");
    const paymentId = String(body.razorpay_payment_id || `pay_local_${Date.now()}`);
    const signature = String(body.razorpay_signature || "");

    const keySecret = process.env.RAZORPAY_KEY_SECRET || "";

    if (keySecret && signature && orderId && !orderId.startsWith("order_local_")) {
      const expected = crypto
        .createHmac("sha256", keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

      if (expected !== signature) {
        return NextResponse.json(
          { ok: false, error: "Invalid payment signature verification." },
          { status: 400 }
        );
      }
    }

    const days = cycle === "yearly" ? 365 : 30;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

    return NextResponse.json({
      ok: true,
      subscription: {
        tier,
        cycle,
        status: "ACTIVE",
        paymentId,
        orderId,
        expiresAt,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Payment verification error" },
      { status: 500 }
    );
  }
}
