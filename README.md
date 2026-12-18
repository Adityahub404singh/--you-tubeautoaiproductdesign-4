# ★ YouTubeAuto.ai Studio — Zero-Editing AI Auto-Clipping & Social Autopilot ★

<div align="center">

**Turn one idea or raw video into daily 9:16 Shorts & Reels — clipped locally with FFmpeg, delivered via Cloudinary, and autoposted to YouTube & Instagram.**

[![Live Studio](https://img.shields.io/badge/Live%20Studio-Vercel%20Production-0B0F19?style=for-the-badge&logo=vercel)](https://v0-you-tube-auto-ai-product-design.vercel.app)
[![GitHub Repo](https://img.shields.io/badge/GitHub-Adityahub404singh-111827?style=for-the-badge&logo=github)](https://github.com/Adityahub404singh/--you-tubeautoaiproductdesign-4)
[![Stack](https://img.shields.io/badge/Next.js%2016-App%20Router-000000?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![Database](https://img.shields.io/badge/Prisma-Neon%20PostgreSQL-0F172A?style=for-the-badge&logo=postgresql)](https://neon.tech/)
[![Media CDN](https://img.shields.io/badge/Cloudinary-Cloud%20First-1E293B?style=for-the-badge&logo=cloudinary)](https://cloudinary.com/)
[![Auto Clipping](https://img.shields.io/badge/FFmpeg-100%25%20Free%20Local-064E3B?style=for-the-badge&logo=ffmpeg)](https://ffmpeg.org/)

</div>

> **Philosophy:** *"Roz ek video daalna luck nahi, compound growth hai."*  
> Built for creators, faceless channels, agencies, and students who want **100% free local clipping on their own PC/laptop**, **zero-watermark rendering**, and **automated cross-platform publishing** without burning out at 2 AM.

---

## ★ Trending Highlights & Why Creators Use It

- **100% Free Local Auto-Clipping:** Cut, reframe (`9:16`, `16:9`, `1:1`), normalize loudness, and burn captions locally using **FFmpeg** — zero paid timeline lock-in.
- **Hybrid Local + Cloud Engine:** Preview and slice privately on your machine (`localhost:3000`); upload approved MP4s to **Cloudinary** (`https://res.cloudinary.com/...`) for serverless Instagram Reels & Vercel workers.
- **Multi-Platform Autopilot:**
  - **YouTube Shorts & Long-Form:** OAuth token refresh (`lib/yt-access-token.ts`), resumable upload, SHA-256 deduplication, `externalId` tracking.
  - **Instagram Reels:** Meta Graph API container creation, processing poll, publish, permalink lookup, `IG_AUTH_MISSING` & `IG_NEEDS_CLOUD_URL` safety guards.
  - **Cross-Channel Content Plan:** Unified metadata & scheduling architecture ready for **X (Twitter)**, **LinkedIn**, and **Facebook Page** workflows.
- **Zero-Time-Waste Orchestration:** `lib/studio-orchestrator.ts` processes due `PublishRecord` rows (`state` in `approved` / `scheduled`, `userApproved: true`, `scheduledAt <= now`).
- **Built-In SEO Stack:** `app/robots.ts`, `app/sitemap.ts`, `app/opengraph-image.tsx`, and `lib/seo.ts` (`SoftwareApplication` JSON-LD).

---

## Table of Contents

1. [System Architecture & Scheduling Reality](#1-system-architecture--scheduling-reality)
2. [Complete Local Setup From Scratch (Windows PowerShell)](#2-complete-local-setup-from-scratch-windows-powershell)
3. [100% Free Local Auto-Clipping Engine (FFmpeg + Voice + Captions)](#3-100-free-local-auto-clipping-engine-ffmpeg--voice--captions)
4. [Social Media Connections & Zero-Waste OAuth Guide](#4-social-media-connections--zero-waste-oauth-guide)
   - [YouTube Data API v3 & Google OAuth 2.0](#41-youtube-data-api-v3--google-oauth-20)
   - [Instagram Business / Creator & Meta Graph API](#42-instagram-business--creator--meta-graph-api)
   - [Facebook Page, X (Twitter) & LinkedIn Notes](#43-facebook-page-x-twitter--linkedin-notes)
5. [Cloudinary Cloud-First Media Pipeline](#5-cloudinary-cloud-first-media-pipeline)
6. [Database Schema, Ownership Rules & Queue Hygiene](#6-database-schema-ownership-rules--queue-hygiene)
7. [API Endpoints Reference](#7-api-endpoints-reference)
8. [Environment Variables (`.env.local` & Vercel)](#8-environment-variables-envlocal--vercel)
9. [Autoposting Queue, Vercel Hobby Limits & Hourly External Cron](#9-autoposting-queue-vercel-hobby-limits--hourly-external-cron)
10. [30-Day Content Calendar & Growth Blueprint](#10-30-day-content-calendar--growth-blueprint)
11. [SEO, Open Graph & Google Search Console Indexing](#11-seo-open-graph--google-search-console-indexing)
12. [Troubleshooting, Disk Space (`ENOSPC`) & Security](#12-troubleshooting-disk-space-enospc--security)

---

## 1. System Architecture & Scheduling Reality

```text
+-----------------------------------------------------------------------+
|                     DARK CREATOR WORKSPACE (UI)                       |
|   /dashboard/studio   /login   Auto-Clipper   30-Day Planner          |
+-----------------------------------+-----------------------------------+
                                    |
         +--------------------------+--------------------------+
         | Local Device (100% Free)                          | Cloud / Serverless
         v                                                     v
+------------------------+                          +------------------------+
| FFmpeg 9:16 Clipper    |                          | Cloudinary CDN         |
| - Hook slice           |   Upload approved MP4    | [https://res.cloudinary](https://res.cloudinary) |
| - Loudness norm        |------------------------->| .com/.../video.mp4     |
| - Burned captions      |                          +-----------+------------+
| - SHA-256 hash         |                                      |
+-----------+------------+                                      |
            |                                                   |
            +-------------------------+-------------------------+
                                      |
                                      v
                    +-----------------------------------+
                    | Neon PostgreSQL (Prisma ORM)      |
                    | SocialAccount  |  PublishRecord   |
                    +-----------------+-----------------+
                                      |
             +------------------------+------------------------+
             v                                                 v
+-------------------------+                       +-------------------------+
| Vercel Hobby Daily Cron |                       | External Hourly Cron    |
| 0 4 * * * autopilot     |                       | GitHub Actions /        |
| 30 4 * * * studio/cron  |                       | cron-job.org            |
+------------+------------+                       | Bearer <CRON_SECRET>    |
             |                                      +------------+------------+
             +------------------------+------------------------+
                                      |
                                      v
                    +-----------------------------------+
                    | lib/youtube-publish.ts            |
                    | +-- publishRecordToYouTube()      |
                    | +-- publishRecordToInstagram()    |
                    +-----------------------------------+
