export type PlanTier = "FREE" | "STARTER" | "CREATOR" | "PRO" | "BUSINESS" | "AGENCY";
export type BillingCycle = "monthly" | "yearly";

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  badge: string;
  monthlyPriceInr: number;
  yearlyPriceInr: number;
  accountsLimit: number;
  weeklyVideoLimit: number; // -1 = unlimited
  scriptsPerMonth: number;
  maxDurationSec: number;
  includedVideoCredits: number;
  revenueSharePct: number;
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
    accountsLimit: 1,
    weeklyVideoLimit: 3,
    scriptsPerMonth: 5,
    maxDurationSec: 30,
    includedVideoCredits: 0,
    revenueSharePct: 15,
    allowAutoPublish: false,
    allowFaceOverlay: false,
    allowVoiceCloning: false,
    allowParallelRender: false,
    features: [
      "Account connection & 5 content ideas/month",
      "Limited AI script generation",
      "Basic captions & hashtags",
      "Manual review before publish",
    ],
  },
  STARTER: {
    id: "STARTER",
    name: "Starter",
    badge: "Starter",
    monthlyPriceInr: 299,
    yearlyPriceInr: 2990,
    accountsLimit: 1,
    weeklyVideoLimit: 7,
    scriptsPerMonth: 30,
    maxDurationSec: 60,
    includedVideoCredits: 0,
    revenueSharePct: 15,
    allowAutoPublish: false,
    allowFaceOverlay: false,
    allowVoiceCloning: false,
    allowParallelRender: false,
    features: [
      "1 social account",
      "30 AI scripts/month + captions & descriptions",
      "Automatic niche detection & basic calendar",
      "Add-on AI video credits available",
    ],
  },
  CREATOR: {
    id: "CREATOR",
    name: "Creator",
    badge: "Recommended",
    monthlyPriceInr: 799,
    yearlyPriceInr: 7990,
    accountsLimit: 2,
    weeklyVideoLimit: 14,
    scriptsPerMonth: 100,
    maxDurationSec: 90,
    includedVideoCredits: 2,
    revenueSharePct: 15,
    allowAutoPublish: true,
    allowFaceOverlay: true,
    allowVoiceCloning: false,
    allowParallelRender: false,
    features: [
      "2 social accounts & 100 AI scripts/month",
      "Full Autopilot scheduling & AI thumbnails",
      "Premium voice options & hook generation",
      "Weekly growth & competitor analysis",
    ],
  },
  PRO: {
    id: "PRO",
    name: "Pro Growth",
    badge: "Pro",
    monthlyPriceInr: 1499,
    yearlyPriceInr: 14990,
    accountsLimit: 5,
    weeklyVideoLimit: 30,
    scriptsPerMonth: 250,
    maxDurationSec: 180,
    includedVideoCredits: 5,
    revenueSharePct: 15,
    allowAutoPublish: true,
    allowFaceOverlay: true,
    allowVoiceCloning: true,
    allowParallelRender: true,
    features: [
      "Up to 5 social accounts & 250 AI scripts/month",
      "Advanced Autopilot & A/B content experiments",
      "Detailed channel analytics & audience insights",
      "Priority processing queue",
    ],
  },
  BUSINESS: {
    id: "BUSINESS",
    name: "Business",
    badge: "Team",
    monthlyPriceInr: 2999,
    yearlyPriceInr: 29990,
    accountsLimit: 10,
    weeklyVideoLimit: -1,
    scriptsPerMonth: 600,
    maxDurationSec: 300,
    includedVideoCredits: 12,
    revenueSharePct: 15,
    allowAutoPublish: true,
    allowFaceOverlay: true,
    allowVoiceCloning: true,
    allowParallelRender: true,
    features: [
      "Up to 10 social accounts & team dashboard",
      "Bulk scheduling & centralized reporting",
      "Custom usage-based AI video credits",
      "Dedicated support & SLA",
    ],
  },
  AGENCY: {
    id: "AGENCY",
    name: "Agency",
    badge: "Legacy",
    monthlyPriceInr: 2999,
    yearlyPriceInr: 29990,
    accountsLimit: 10,
    weeklyVideoLimit: -1,
    scriptsPerMonth: 600,
    maxDurationSec: 300,
    includedVideoCredits: 12,
    revenueSharePct: 15,
    allowAutoPublish: true,
    allowFaceOverlay: true,
    allowVoiceCloning: true,
    allowParallelRender: true,
    features: [
      "Same limits as Business tier (backwards-compatible alias)",
    ],
  },
};

export interface PayableResult {
  baseInr: number;
  discountInr: number;
  finalInr: number;
  promoApplied: boolean;
}

export function calculatePayableInr(
  plan: PlanTier,
  cycle: BillingCycle = "monthly",
  promoCode?: string
): PayableResult {
  const def = SUBSCRIPTION_PLANS[plan];
  const baseInr = def ? (cycle === "yearly" ? def.yearlyPriceInr : def.monthlyPriceInr) : 0;
  const code = (promoCode || "").trim().toUpperCase();

  let discountInr = 0;
  let promoApplied = false;

  // Add/adjust valid promo codes here
  if (code === "LAUNCH20" && baseInr > 0) {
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
