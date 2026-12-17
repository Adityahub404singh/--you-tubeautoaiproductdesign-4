import path from "node:path";
import { readFile } from "node:fs/promises";
import nextEnv from "@next/env";
import { PrismaClient } from "@prisma/client";

nextEnv.loadEnvConfig(process.cwd());

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required in .env.local or .env to seed the Studio catalog.");
}

const prisma = new PrismaClient({ log: ["error"] });

async function main() {
  const catalog = JSON.parse(await readFile(path.resolve("data/studio-catalog.json"), "utf8"));

  for (const category of catalog.categories) {
    const { subcategoryIds, ...fields } = category;
    await prisma.category.upsert({
      where: { id: category.id },
      create: {
        id: category.id,
        name: category.name,
        version: category.version,
        displayOrder: category.order,
        facelessDefault: category.facelessDefault,
        configJson: JSON.stringify(fields),
      },
      update: {
        name: category.name,
        version: category.version,
        displayOrder: category.order,
        facelessDefault: category.facelessDefault,
        isActive: true,
        configJson: JSON.stringify(fields),
      },
    });
  }

  for (const subcategory of catalog.subcategories) {
    await prisma.subcategory.upsert({
      where: { id: subcategory.id },
      create: {
        id: subcategory.id,
        categoryId: subcategory.categoryId,
        name: subcategory.name,
        version: subcategory.version,
        displayOrder: subcategory.order,
        faceless: subcategory.faceless,
        scriptTemplate: subcategory.scriptTemplate,
        hookTypesJson: JSON.stringify(subcategory.hookTypes),
        sceneRulesJson: JSON.stringify(subcategory.sceneRules),
        visualStyleGuide: subcategory.visualStyleGuide,
        defaultVoiceStyle: subcategory.defaultVoiceStyle,
        captionPreset: subcategory.captionPreset,
        musicCategory: subcategory.musicCategory,
        thumbnailThemeJson: JSON.stringify(subcategory.thumbnailTheme),
        visualEnginesJson: JSON.stringify(subcategory.visualEngines),
        legacyEngine: subcategory.legacyEngine,
        freeModeNote: subcategory.freeModeNote,
      },
      update: {
        categoryId: subcategory.categoryId,
        name: subcategory.name,
        version: subcategory.version,
        displayOrder: subcategory.order,
        faceless: subcategory.faceless,
        scriptTemplate: subcategory.scriptTemplate,
        hookTypesJson: JSON.stringify(subcategory.hookTypes),
        sceneRulesJson: JSON.stringify(subcategory.sceneRules),
        visualStyleGuide: subcategory.visualStyleGuide,
        defaultVoiceStyle: subcategory.defaultVoiceStyle,
        captionPreset: subcategory.captionPreset,
        musicCategory: subcategory.musicCategory,
        thumbnailThemeJson: JSON.stringify(subcategory.thumbnailTheme),
        visualEnginesJson: JSON.stringify(subcategory.visualEngines),
        legacyEngine: subcategory.legacyEngine,
        freeModeNote: subcategory.freeModeNote,
        isActive: true,
      },
    });
  }

  const presetGroups = [
    ["format", catalog.formatPresets],
    ["duration", catalog.durationPresets],
    ["caption", catalog.captionPresets],
    ["voice-style", catalog.voiceStyles],
  ];

  for (const [kind, presets] of presetGroups) {
    for (const preset of presets) {
      const id = `${kind}-${preset.id}`;
      const configJson = JSON.stringify(preset);
      await prisma.preset.upsert({
        where: { id },
        create: { id, kind, version: 1, configJson },
        update: { kind, version: 1, configJson, isActive: true },
      });
    }
  }

  console.log(
    `Seeded ${catalog.categories.length} categories, ${catalog.subcategories.length} subcategories, and ${presetGroups.reduce((sum, [, presets]) => sum + presets.length, 0)} presets.`
  );
}

main()
  .catch((err) => {
    console.error("Studio catalog seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });