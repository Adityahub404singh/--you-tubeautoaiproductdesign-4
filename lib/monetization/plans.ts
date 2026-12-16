export type PlanTier = "FREE" | "PRO" | "AGENCY";
export type BillingCycle = "monthly" | "yearly";

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  badge: string;
  monthlyPriceInr: number;
  yearlyPriceInr: number;
  weeklyVideoLimit: number; // -1 = unlimited
  maxDurationSec: number;
  allowAutoPublish: boolean;
  allowFaceOverlay: boolean;
  allowVoiceCloning: boolean;
  allowParallelRender: boolean;
  features: string[];
}

export const SUBSCRIPTION_PLANS: Record<PlanTier, PlanDefinition> = {
  FREE: {
    id: "FREE",
    name: "Starter Free",
    badge: "Free",
    monthlyPriceInr: 0,
    yearlyPriceInr: 0,
    weeklyVideoLimit: 3,
    maxDurationSec: 30,
    allowAutoPublish: false,
    allowFaceOverlay: false,
    allowVoiceCloning: false,
    allowParallelRender: false,
    features: [
      "3 Autopilot Shorts per week",
      "Up to 30s vertical render",
      "Standard Hindi & English TTS",
      "Manual Vault review before publish",
    ],
  },
  PRO: {
    id: "PRO",
    name: "Pro Creator",
    badge: "Most Popular",
    monthlyPriceInr: 499,
    yearlyPriceInr: 4999,
    weeklyVideoLimit: -1,
    maxDurationSec: 60,
    allowAutoPublish: true,
    allowFaceOverlay: true,
    allowVoiceCloning: true,
    allowParallelRender: false,
    features: [
      "Unlimited Autopilot Shorts & Reels",
      "60s Full-HD 1080x1920 renders",
      "My Face Overlay + Custom Voice Studio",
      "Direct Auto-Publish (YouTube + Instagram)",
      "6:00 PM IST Peak Viral Scheduler",
    ],
  },
  AGENCY: {
    id: "AGENCY",
    name: "Creator Empire",
    badge: "Unlimited Scale",
    monthlyPriceInr: 1499,
    yearlyPriceInr: 14999,
    weeklyVideoLimit: -1,
    maxDurationSec: 60,
    allowAutoPublish: true,
    allowFaceOverlay: true,
    allowVoiceCloning: true,
    allowParallelRender: true,
    features: [
      "Everything in Pro Creator",
      "Parallel Multi-Job Render Queue",
      "Multi-Channel Outlier Intelligence",
      "Priority GPU Rendering & Support",
    ],
  },
};

export function calculatePayableInr(
  tier: PlanTier,
  cycle: BillingCycle,
  promoCode?: string
): { baseInr: number; discountInr: number; finalInr: number; promoApplied: boolean } {
  const plan = SUBSCRIPTION_PLANS[tier] || SUBSCRIPTION_PLANS.PRO;
  const baseInr = cycle === "yearly" ? plan.yearlyPriceInr : plan.monthlyPriceInr;
  const code = (promoCode || "").trim().toUpperCase();

  let discountInr = 0;
  let promoApplied = false;

  if (baseInr > 0 && (code === "CREATOR20" || code === "LAUNCH20" || code === "INDIA20")) {
    discountInr = Math.round(baseInr * 0.2);
    promoApplied = true;
  }

  return {
    baseInr,
    discountInr,
    finalInr: Math.max(0, baseInr - discountInr),
    promoApplied,
  };
}
