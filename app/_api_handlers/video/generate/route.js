import { generateVideo } from "@/lib/video-generator.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request) {
  return generateVideo(request);
}