export const LOCAL_HELPER_URL = "http://127.0.0.1:4000";
export const LOCAL_HELPER_ZIP_PATH = "/downloads/hypit-local-worker.zip";

export async function isLocalHelperRunning(): Promise<boolean> {
  try {
    const res = await fetch(`${LOCAL_HELPER_URL}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchYoutubeAsMp4FromLocal(
  youtubeUrl: string,
  onStatus?: (msg: string) => void
): Promise<File> {
  onStatus?.("Downloading YouTube video via your local helper...");
  const res = await fetch(
    `${LOCAL_HELPER_URL}/download?url=${encodeURIComponent(youtubeUrl)}`
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(errText || "Local helper could not download this YouTube video.");
  }
  const blob = await res.blob();
  if (!blob || blob.size < 10240) {
    throw new Error("Downloaded video file is empty or invalid.");
  }
  return new File([blob], "youtube-local-import.mp4", { type: "video/mp4" });
}