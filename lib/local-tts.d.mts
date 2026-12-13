export function hasLocalFlite(ffmpeg?: string): Promise<boolean>;
export function renderLocalFlite(options: { text: string; outputPath: string; language: string; ffmpeg?: string; timeoutMs?: number }): Promise<{ provider: string; voice: string; language: string; notice: string } | null>;
