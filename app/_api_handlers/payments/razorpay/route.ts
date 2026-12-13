import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import Razorpay from "razorpay";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const PLANS: Record<string, { amount: number; credits: number }> = {
  starter: { amount: 499, credits: 20 },
  pro: { amount: 999, credits: 60 },
  creator: { amount: 1999, credits: 150 },
};

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const email = session?.user?.email;
    if (!email) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    const planId = (body as Record<string, unknown>).plan;
    if (typeof planId !== "string" || !Object.hasOwn(PLANS, planId)) return NextResponse.json({ error: "Invalid plan selected." }, { status: 400 });

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) return NextResponse.json({ error: "Payment gateway is not configured." }, { status: 503 });

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) return NextResponse.json({ error: "User account was not found." }, { status: 404 });

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const plan = PLANS[planId];
    const order = await razorpay.orders.create({
      amount: plan.amount * 100,
      currency: "INR",
      receipt: `plan_${planId}_${Date.now()}`,
      notes: { plan: planId, customerEmail: email, credits: String(plan.credits) },
    });

    await prisma.payment.create({
      data: { id: order.id, userId: user.id, type: planId, amount: plan.amount, status: "pending" },
    });

    return NextResponse.json({ success: true, orderId: order.id, amount: order.amount, currency: order.currency });
  } catch {
    console.error("Razorpay order creation failed.");
    return NextResponse.json({ error: "Unable to create payment order." }, { status: 500 });
  }
}
