export type LocalScriptProfile = { engine: string; visualDirection: string };
export function makeLocalScriptData(topic: string, subcategory: string, language: string, targetSeconds: number, sceneCount: number, profile: LocalScriptProfile): {
  title: string; hook: string; script: string; scenes: Array<{ narration: string; visualDirection: string; onScreenText: string; transition: string }>;
  description: string; keyPoints: string[]; callToAction: string; thumbnailText: string; tags: string[];
};
