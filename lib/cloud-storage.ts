import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );
}

export async function uploadMediaToCloud(
  localFilePath: string,
  resourceType: "video" | "image" = "video",
  folder = "hypit-studio"
): Promise<string | null> {
  if (!isCloudinaryConfigured()) return null;
  const res = await cloudinary.uploader.upload(localFilePath, {
    resource_type: resourceType,
    folder,
    overwrite: true,
  });
  return res.secure_url || null;
}