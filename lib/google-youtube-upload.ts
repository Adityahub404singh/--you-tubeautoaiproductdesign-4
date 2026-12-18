import { getValidYouTubeAccessToken } from "@/lib/yt-access-token";

export interface UploadYouTubeShortInput {
  userId: string;
  videoUrl: string;
  title: string;
  description: string;
  tags?: string[];
  privacyStatus?: "public" | "unlisted" | "private";
}

export async function uploadVideoToYouTubeFromUrl(input: UploadYouTubeShortInput) {
  if (!/^https:\/\//i.test(input.videoUrl)) {
    throw new Error("YT_NEEDS_CLOUD_URL: Video URL must be public HTTPS for serverless upload.");
  }
  const accessToken = await getValidYouTubeAccessToken(input.userId);
  const mediaRes = await fetch(input.videoUrl, { cache: "no-store" });
  if (!mediaRes.ok) throw new Error(`Failed to fetch media from URL (${mediaRes.status})`);

  const contentType = mediaRes.headers.get("content-type") || "video/mp4";
  const buffer = Buffer.from(await mediaRes.arrayBuffer());

  const initRes = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": contentType,
        "X-Upload-Content-Length": String(buffer.byteLength),
      },
      body: JSON.stringify({
        snippet: {
          title: input.title.slice(0, 100),
          description: input.description.slice(0, 5000),
          tags: (input.tags || []).slice(0, 15),
          categoryId: "22",
        },
        status: { privacyStatus: input.privacyStatus || "public", selfDeclaredMadeForKids: false },
      }),
    }
  );
  if (!initRes.ok) throw new Error(`YouTube resumable init failed (${initRes.status}): ${await initRes.text()}`);

  const uploadUri = initRes.headers.get("location");
  if (!uploadUri) throw new Error("YouTube resumable upload URI missing");

  const uploadRes = await fetch(uploadUri, {
    method: "PUT",
    headers: { "Content-Type": contentType, "Content-Length": String(buffer.byteLength) },
    body: buffer,
  });
  if (!uploadRes.ok) throw new Error(`YouTube binary upload failed (${uploadRes.status}): ${await uploadRes.text()}`);

  const uploaded = (await uploadRes.json()) as { id?: string };
  if (!uploaded.id) throw new Error("YouTube upload succeeded without video id");

  return {
    videoId: uploaded.id,
    watchUrl: `https://www.youtube.com/watch?v=${uploaded.id}`,
    shortsUrl: `https://www.youtube.com/shorts/${uploaded.id}`,
    channelId: "mine",
  };
}