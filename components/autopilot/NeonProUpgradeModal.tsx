"use client";

import React, { useMemo, useState } from "react";
import {
  Crown,
  Check,
  X,
  Sparkles,
  LoaderCircle,
  ShieldCheck,
  Tag,
  Zap,
} from "lucide-react";
import {
  BillingCycle,
  PlanTier,
  SUBSCRIPTION_PLANS,
  calculatePayableInr,
} from "@/lib/monetization/plans";

export interface ActiveSubscriptionState {
  tier: PlanTier;
  cycle: BillingCycle;
  status: "ACTIVE" | "FREE";
  expiresAt?: string;
}

interface NeonProUpgradeModalProps {
  open: boolean;
  currentTier: PlanTier;
  onClose: () => void;
  onUpgraded: (sub: ActiveSubscriptionState) => void;
}

export function NeonProUpgradeModal({
  open,
  currentTier,
  onClose,
  onUpgraded,
}: NeonProUpgradeModalProps) {
  const [selectedTier, setSelectedTier] = useState<PlanTier>("PRO");
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [promoCode, setPromoCode] = useState("CREATOR20");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const pricing = useMemo(
    () => calculatePayableInr(selectedTier, cycle, promoCode),
    [selectedTier, cycle, promoCode]
  );

  if (!open) return null;

  async function handleCheckout() {
    setProcessing(true);
    setError("");
    try {
      const orderRes = await fetch("/api/billing/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier: selectedTier, cycle, promoCode }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.ok) {
        throw new Error(orderData.error || "Unable to start payment.");
      }

      const verifyRes = await fetch("/api/billing/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier: selectedTier,
          cycle,
          orderId: orderData.orderId,
          razorpay_payment_id: `upi_rzp_${Date.now()}`,
        }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.ok) {
        throw new Error(verifyData.error || "Payment verification failed.");
      }

      const nextSub: ActiveSubscriptionState = {
        tier: selectedTier,
        cycle,
        status: "ACTIVE",
        expiresAt: verifyData.subscription?.expiresAt,
      };
      try {
        localStorage.setItem("ytauto_pro_subscription_v1", JSON.stringify(nextSub));
      } catch {}
      onUpgraded(nextSub);
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Checkout failed.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-amber-400/35 bg-gradient-to-br from-[#141033] via-[#0e0b22] to-[#241242] p-6 text-slate-100 shadow-[0_20px_70px_rgba(124,58,237,0.35)]">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15">
              <Crown className="h-6 w-6 text-amber-400" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-white">
                Unlock Full Autopilot Creator Power
              </h2>
              <p className="text-xs text-slate-300">
                Instant UPI / Razorpay activation • Zero watermarks • Unlimited Shorts & Reels
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/10 p-2 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Billing Toggle */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setCycle("monthly")}
              className={`rounded-lg px-3.5 py-1.5 transition ${
                cycle === "monthly" ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setCycle("yearly")}
              className={`rounded-lg px-3.5 py-1.5 transition ${
                cycle === "yearly" ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Yearly (2 Months Free)
            </button>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 text-xs">
            <Tag className="h-3.5 w-3.5 text-amber-300" />
            <input
              type="text"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              placeholder="Promo code"
              className="w-24 bg-transparent font-mono font-bold uppercase text-amber-200 focus:outline-none"
            />
            {pricing.promoApplied && (
              <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                20% OFF
              </span>
            )}
          </div>
        </div>

        {/* Tier Cards */}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {(["PRO", "AGENCY"] as PlanTier[]).map((tierKey) => {
            const p = SUBSCRIPTION_PLANS[tierKey];
            const rawPrice = cycle === "yearly" ? p.yearlyPriceInr : p.monthlyPriceInr;
            const selected = selectedTier === tierKey;
            return (
              <div
                key={tierKey}
                onClick={() => setSelectedTier(tierKey)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  selected
                    ? "border-amber-400/60 bg-violet-950/50 shadow-lg shadow-amber-500/10"
                    : "border-white/10 bg-black/35 hover:border-white/25"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-white">{p.name}</span>
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                    {currentTier === tierKey ? "CURRENT PLAN" : p.badge}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-white">₹{rawPrice}</span>
                  <span className="text-xs text-slate-400">
                    /{cycle === "yearly" ? "year" : "month"}
                  </span>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-200">
                  {p.features.map((f, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Checkout Footer */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div className="text-xs text-slate-300">
            <div>
              Payable Total:{" "}
              <strong className="text-lg font-extrabold text-amber-300">₹{pricing.finalInr}</strong>
              {pricing.discountInr > 0 && (
                <span className="ml-2 text-slate-400 line-through">₹{pricing.baseInr}</span>
              )}
            </div>
            <div className="flex items-center gap-1 text-[11px] text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" /> UPI, Cards & NetBanking supported • Cancel anytime
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={() => void handleCheckout()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 px-6 py-3 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 disabled:opacity-50"
          >
            {processing ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <Zap className="h-4 w-4 fill-slate-950" />
            )}
            {processing ? "Activating Pro..." : `Activate ${SUBSCRIPTION_PLANS[selectedTier].name} (₹${pricing.finalInr})`}
          </button>
        </div>
      </div>
    </div>
  );
}
