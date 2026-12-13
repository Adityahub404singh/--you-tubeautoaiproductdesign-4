import { resolveStudioSelection } from "@/lib/category-registry.mjs";

export type ProductionEngineId =
  | "engine_a_cinematic"
  | "engine_b_typography"
  | "engine_c_explainer"
  | "engine_d_repurposing"
  | "engine_e_marketing";

export interface EngineExecutionPlan {
  engineId: ProductionEngineId;
  legacyEngine: "typography" | "cinematic" | "genai";
  strictNoSlideshowFallback: boolean;
  creditCost: number;
  requiresCommercialLicenseCheck: boolean;
}

export function resolveProductionEngine(
  categoryId: string,
  subcategoryId?: string,
  hasUserSourceFootage = false
): EngineExecutionPlan {
  const normalizedCat = categoryId.trim().toLowerCase();

  if (hasUserSourceFootage || ["podcast", "repurpose", "interview"].includes(normalizedCat)) {
    return {
      engineId: "engine_d_repurposing",
      legacyEngine: "cinematic",
      strictNoSlideshowFallback: false,
      creditCost: 2,
      requiresCommercialLicenseCheck: true,
    };
  }

  if (["marketing", "product_ads", "brand_story", "promo"].includes(normalizedCat)) {
    return {
      engineId: "engine_e_marketing",
      legacyEngine: "genai",
      strictNoSlideshowFallback: true,
      creditCost: 5,
      requiresCommercialLicenseCheck: true,
    };
  }

  if (["science", "education", "infographics", "facts", "tech"].includes(normalizedCat)) {
    return {
      engineId: "engine_c_explainer",
      legacyEngine: "genai",
      strictNoSlideshowFallback: true,
      creditCost: 4,
      requiresCommercialLicenseCheck: true,
    };
  }

  const selection = resolveStudioSelection(normalizedCat, subcategoryId);
  const legacy = selection.ok ? selection.engine : "cinematic";

  if (legacy === "typography") {
    return {
      engineId: "engine_b_typography",
      legacyEngine: "typography",
      strictNoSlideshowFallback: false,
      creditCost: 1,
      requiresCommercialLicenseCheck: true,
    };
  }

  return {
    engineId: "engine_a_cinematic",
    legacyEngine: legacy === "genai" ? "genai" : "cinematic",
    strictNoSlideshowFallback: true,
    creditCost: legacy === "genai" ? 5 : 3,
    requiresCommercialLicenseCheck: true,
  };
}