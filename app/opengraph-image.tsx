import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "YouTubeAuto.ai — Automated YouTube Shorts & Instagram Reels Studio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "linear-gradient(135deg, #090d16 0%, #111b33 55%, #1d2d50 100%)",
          color: "#f8fafc",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ fontSize: 28, color: "#93c5fd", letterSpacing: 1 }}>
          AUTOMATED SHORT-FORM PUBLISHING
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.08 }}>
            YouTubeAuto.ai
          </div>
          <div style={{ fontSize: 32, color: "#cbd5e1", maxWidth: 920 }}>
            AI video clipping, Cloudinary cloud delivery, and scheduled YouTube Shorts &amp; Instagram Reels.
          </div>
        </div>
        <div style={{ fontSize: 24, color: "#94a3b8" }}>
          v0-you-tube-auto-ai-product-design.vercel.app
        </div>
      </div>
    ),
    size
  );
}