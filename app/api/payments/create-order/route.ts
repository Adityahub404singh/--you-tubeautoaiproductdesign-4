
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import Razorpay from "razorpay";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const PLAN_PRICES: Record<string, number> = {
  starter: 499,
  pro: 999,
  creator: 1999,
};
const PLAN_CREDITS: Record<string, number> = {
  starter: 20,
  pro: 60,
  creator: 150,
};

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "Please log in first." },
        { status: 401 }
      );
    }

    const body: unknown = await req.json();
    const plan = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>).plan : undefined;

    if (typeof plan !== "string" || !Object.hasOwn(PLAN_PRICES, plan)) {
      return NextResponse.json(
        { error: "Invalid plan selected." },
        { status: 400 }
      );
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Payment gateway is not configured." },
        { status: 500 }
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const amount = PLAN_PRICES[plan] * 100;
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    if (!user) return NextResponse.json({ error: "User account was not found." }, { status: 404 });

    const customerEmail = session.user.email;
    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `plan_${plan}_${Date.now()}`,
      notes: {
        plan,
        customerEmail,
        credits: String(PLAN_CREDITS[plan]),
      },
    });

    await prisma.payment.create({ data: { id: order.id, userId: user.id, type: plan, amount: PLAN_PRICES[plan], status: "pending" } });

    return NextResponse.json({
      success: true,
      id: order.id,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
    });
    } catch {
    console.error("Razorpay order creation failed.");

    return NextResponse.json(
      { error: "Unable to create payment order." },
      { status: 500 }
    );
  }
}
