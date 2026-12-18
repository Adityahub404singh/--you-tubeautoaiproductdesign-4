import type { Metadata } from "next";

export const SITE_URL = "https://v0-you-tube-auto-ai-product-design.vercel.app";
export const SITE_NAME = "YouTubeAuto.ai";

export const defaultMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "YouTubeAuto.ai — Automated YouTube Shorts & Instagram Reels Studio",
    template: "%s | YouTubeAuto.ai",
  },
  description:
    "Automate AI video generation, auto-clipping, Cloudinary media hosting, and scheduled publishing for YouTube Shorts and Instagram Reels.",
  keywords: [
    "YouTubeAuto.ai",
    "YouTube Shorts automation",
    "Instagram Reels scheduler",
    "AI video clipper",
    "automated video publishing",
    "Cloudinary video workflow",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: "YouTubeAuto.ai — Automated YouTube Shorts & Instagram Reels Studio",
    description:
      "AI video clipping, cloud-backed delivery, and cron-driven publishing for Shorts and Reels.",
  },
  twitter: {
    card: "summary_large_image",
    title: "YouTubeAuto.ai — Automated YouTube Shorts & Instagram Reels Studio",
    description:
      "AI video clipping, cloud-backed delivery, and cron-driven publishing for Shorts and Reels.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export function buildSoftwareJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    url: SITE_URL,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    description:
      "Automated short-form video creation and publishing studio for YouTube Shorts and Instagram Reels.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
    },
  };
}