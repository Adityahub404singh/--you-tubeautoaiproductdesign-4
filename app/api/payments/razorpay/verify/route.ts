import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const PLANS: Record<string, { amount: number; credits: number; accountPlan: string }> = {
  starter: { amount: 499, credits: 20, accountPlan: "pro" },
  pro: { amount: 999, credits: 60, accountPlan: "pro" },
  creator: { amount: 1999, credits: 150, accountPlan: "agency" },
};

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const email = session?.user?.email;
    if (!email) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    const input = body as Record<string, unknown>;
    const orderId = input.razorpay_order_id;
    const paymentId = input.razorpay_payment_id;
    const signature = input.razorpay_signature;
    const planId = input.plan;
    if (typeof orderId !== "string" || typeof paymentId !== "string" || typeof signature !== "string" || typeof planId !== "string" || !Object.hasOwn(PLANS, planId)) {
      return NextResponse.json({ error: "Invalid payment details." }, { status: 400 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) return NextResponse.json({ error: "Payment gateway is not configured." }, { status: 503 });

    const plan = PLANS[planId];
    const expected = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest();
    const supplied = Buffer.from(signature, "hex");
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) return NextResponse.json({ error: "User account was not found." }, { status: 404 });
    const storedPayment = await prisma.payment.findUnique({ where: { id: orderId } });
    if (!storedPayment || storedPayment.userId !== user.id || storedPayment.type !== planId || storedPayment.amount !== plan.amount) {
      return NextResponse.json({ error: "Payment order does not match this account and plan." }, { status: 400 });
    }
    if (storedPayment.status === "success") return NextResponse.json({ success: true, plan: planId, message: "Payment was already applied." });
    if (storedPayment.status !== "pending") return NextResponse.json({ error: "Payment order is not pending." }, { status: 409 });

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const [order, payment] = await Promise.all([razorpay.orders.fetch(orderId), razorpay.payments.fetch(paymentId)]);
    if (order.id !== orderId || order.amount !== plan.amount * 100 || order.currency !== "INR" || order.notes?.plan !== planId || order.notes?.customerEmail !== email) {
      return NextResponse.json({ error: "Order details do not match this account or plan." }, { status: 400 });
    }
    if (payment.order_id !== orderId || payment.amount !== plan.amount * 100 || payment.currency !== "INR" || payment.status !== "captured") {
      return NextResponse.json({ error: "Payment has not been captured successfully." }, { status: 400 });
    }

    const applied = await prisma.$transaction(async (tx) => {
      const claim = await tx.payment.updateMany({
        where: { id: orderId, userId: user.id, status: "pending" },
        data: { status: "success" },
      });
      if (claim.count !== 1) return false;
      await tx.user.update({ where: { id: user.id }, data: { plan: plan.accountPlan, paidVideoCredits: { increment: plan.credits }, totalSpent: { increment: plan.amount } } });
      await tx.creditLedger.create({ data: { userId: user.id, amount: plan.credits, type: "PURCHASE", description: `Purchased ${plan.credits} video credits via Razorpay` } });
      return true;
    });
    if (!applied) {
      const latest = await prisma.payment.findUnique({ where: { id: orderId }, select: { status: true } });
      if (latest?.status === "success") return NextResponse.json({ success: true, plan: planId, message: "Payment was already applied." });
      return NextResponse.json({ error: "Payment order is no longer pending." }, { status: 409 });
    }

    return NextResponse.json({ success: true, plan: planId, credits: plan.credits, paymentId });
  } catch {
    console.error("Razorpay payment verification failed.");
    return NextResponse.json({ error: "Unable to verify payment. Contact support if you were charged." }, { status: 500 });
  }
}
