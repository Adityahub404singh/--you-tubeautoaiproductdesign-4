import catalog from "@/data/studio-catalog.json";

export type StudioCatalog = typeof catalog;
export type StudioCategory = StudioCatalog["categories"][number];
export type StudioSubcategory = StudioCatalog["subcategories"][number];

export const STUDIO_CATALOG: StudioCatalog = catalog;

export function getStudioSubcategory(idOrAlias: string): StudioSubcategory | undefined {
  const id = catalog.aliases[idOrAlias as keyof typeof catalog.aliases] ?? idOrAlias;
  return catalog.subcategories.find((item) => item.id === id);
}

export function getStudioCategory(id: string): StudioCategory | undefined {
  return catalog.categories.find((item) => item.id === id);
}

export function getStudioCatalogForClient() {
  return {
    version: catalog.version,
    categories: catalog.categories,
    subcategories: catalog.subcategories,
    formatPresets: catalog.formatPresets,
    durationPresets: catalog.durationPresets,
    captionPresets: catalog.captionPresets,
    voiceStyles: catalog.voiceStyles,
  };
}
