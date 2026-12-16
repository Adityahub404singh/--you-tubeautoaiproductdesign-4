import { NextRequest, NextResponse } from "next/server";
import { BillingCycle, PlanTier, calculatePayableInr } from "@/lib/monetization/plans";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const tier = (body.tier === "AGENCY" ? "AGENCY" : "PRO") as PlanTier;
    const cycle = (body.cycle === "yearly" ? "yearly" : "monthly") as BillingCycle;
    const promoCode = typeof body.promoCode === "string" ? body.promoCode : "";

    const pricing = calculatePayableInr(tier, cycle, promoCode);
    const amountPaise = pricing.finalInr * 100;

    const keyId = process.env.RAZORPAY_KEY_ID || "";
    const keySecret = process.env.RAZORPAY_KEY_SECRET || "";

    // If Razorpay live/test keys are configured, create a real Razorpay order
    if (keyId && keySecret && amountPaise > 0) {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt: `ytauto_${tier.toLowerCase()}_${Date.now()}`,
          notes: { tier, cycle, promoCode },
        }),
      });

      const orderData = await rzpRes.json();
      if (!rzpRes.ok) {
        return NextResponse.json(
          { ok: false, error: orderData?.error?.description || "Razorpay order failed" },
          { status: 400 }
        );
      }

      return NextResponse.json({
        ok: true,
        mode: "razorpay",
        keyId,
        orderId: orderData.id,
        amountPaise: orderData.amount,
        currency: "INR",
        pricing,
      });
    }

    // Instant Sandbox / UPI Direct fallback when keys are not yet set in .env
    return NextResponse.json({
      ok: true,
      mode: "instant_sandbox",
      orderId: `order_local_${Date.now()}`,
      amountPaise,
      currency: "INR",
      pricing,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to initialize checkout" },
      { status: 500 }
    );
  }
}
