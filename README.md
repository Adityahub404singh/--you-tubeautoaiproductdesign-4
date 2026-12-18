# ★ YouTubeAuto.ai Studio — Zero-Editing AI Auto-Clipping, Cloud CDN & Social Autopilot ★

<div align="center">

**Local FFmpeg 9:16 Auto-Clipping · Cloudinary Cloud Delivery · YouTube Shorts & Instagram Reels Autoposting**

[![Live Studio](https://img.shields.io/badge/Live-Vercel%20Production-090D16?style=for-the-badge&logo=vercel)](https://v0-you-tube-auto-ai-product-design.vercel.app)
[![Repository](https://img.shields.io/badge/GitHub-Adityahub404singh-111827?style=for-the-badge&logo=github)](https://github.com/Adityahub404singh/--you-tubeautoaiproductdesign-4)
[![Framework](https://img.shields.io/badge/Next.js%2016-App%20Router-000000?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![Database](https://img.shields.io/badge/Prisma-Neon%20PostgreSQL-0F172A?style=for-the-badge&logo=postgresql)](https://neon.tech/)
[![Media](https://img.shields.io/badge/Cloudinary-HTTPS%20CDN-1E293B?style=for-the-badge&logo=cloudinary)](https://cloudinary.com/)
[![Local Engine](https://img.shields.io/badge/FFmpeg-100%25%20Free%20Local-064E3B?style=for-the-badge&logo=ffmpeg)](https://ffmpeg.org/)

</div>

> *"Roz ek video daalna luck nahi, compound growth hai."*  
> Built for creators, faceless channels, movie-recap/educational studios, and engineering teams who want **100% free local clipping on their own machine**, **zero-watermark exports**, **strict database ownership checks**, and **automated cross-platform publishing**.

---

## Table of Contents

1. [Executive Summary & Core Value](#1-executive-summary--core-value)
2. [System Architecture, Data Flow & Scheduling Reality](#2-system-architecture-data-flow--scheduling-reality)
3. [Repository Map & Critical Modules](#3-repository-map--critical-modules)
4. [Complete Local Setup From Scratch (Windows PowerShell)](#4-complete-local-setup-from-scratch-windows-powershell)
5. [100% Free Local Auto-Clipping Pipeline (FFmpeg + Audio + Captions)](#5-100-free-local-auto-clipping-pipeline-ffmpeg--audio--captions)
6. [Social Media Connections, OAuth & Ownership Rules](#6-social-media-connections-oauth--ownership-rules)
7. [Cloudinary Cloud-First Media & Fallback Strategy](#7-cloudinary-cloud-first-media--fallback-strategy)
8. [Prisma Schema, Queue States & Reconciliation](#8-prisma-schema-queue-states--reconciliation)
9. [API Endpoints, Auth Gates & Cron Contracts](#9-api-endpoints-auth-gates--cron-contracts)
10. [Environment Variables (Local, CI & Vercel Production)](#10-environment-variables-local-ci--vercel-production)
11. [Vercel Hobby Cron Limits & External Hourly Automation](#11-vercel-hobby-cron-limits--external-hourly-automation)
12. [SEO, Open Graph, JSON-LD & Search Console](#12-seo-open-graph-json-ld--search-console)
13. [Growth, Monetization, Quotas & Moderation](#13-growth-monetization-quotas--moderation)
14. [Runbooks, Diagnostics & Disk Space (`ENOSPC`) Recovery](#14-runbooks-diagnostics--disk-space-enospc-recovery)
15. [Security, Secret Rotation & Git Hygiene](#15-security-secret-rotation--git-hygiene)
16. [Multi-File Docs Expansion Blueprint (4,000+ Lines Standard)](#16-multi-file-docs-expansion-blueprint-4000-lines-standard)

---

## 1. Executive Summary & Core Value

**YouTubeAuto.ai Studio** solves the two biggest failure modes of AI short-form automation:
1. **Editing Lock-In & Cost:** Creators can slice, crop (`9:16`), normalize audio (`-14 LUFS`), burn subtitles, and inspect SHA-256 hashes locally using free open-source tools before spending cloud/API quota.
2. **Serverless Publishing Drift:** Hosted workers cannot read local laptop disk paths (`/storage/videos` or `/api/hypit/stream`). This architecture enforces cloud HTTPS URLs (`https://res.cloudinary.com/...`) for remote Reels/Shorts publishing while keeping draft work private.

---

## 2. System Architecture, Data Flow & Scheduling Reality

```text
+-----------------------------------------------------------------------------+
|                        CREATOR STUDIO (UI / APP ROUTER)                   |
|   /dashboard/studio    /login    Auto-Clipper    Queue & Schedule View      |
+--------------------------------------+--------------------------------------+
                                       |
             +-------------------------+-------------------------+
             | Local Device (100% Free)                          | Cloud Delivery
             v                                                   v
+-------------------------+                         +-------------------------+
| FFmpeg 9:16 Pipeline    |                         | Cloudinary CDN          |
| - Hook slice & speed    |   Upload approved MP4   | [https://res.cloudinary](https://res.cloudinary)  |
| - Loudness normalization|------------------------>| .com/.../clip.mp4       |
| - Burned SRT subtitles  |                         +------------+------------+
| - SHA-256 / audio hash  |                                      |
+------------+------------+                                      |
             |                                                   |
             +-------------------------+-------------------------+
                                       |
                                       v
                    +---------------------------------------+
                    | Neon PostgreSQL (Prisma ORM)          |
                    | SocialAccount   |   PublishRecord     |
                    +-------------------+-------------------+
                                       |
              +------------------------+------------------------+
              v                                                 v
+--------------------------+                      +--------------------------+
| Vercel Hobby Daily Cron  |                      | External Hourly Cron     |
| /api/cron/autopilot      |                      | GitHub Actions /         |
| /api/studio/cron         |                      | cron-job.org             |
| (Once daily in Hobby)    |                      | Bearer <CRON_SECRET>     |
+------------+-------------+                      +------------+-------------+
             |                                                 |
             +------------------------+------------------------+
                                       |
                                       v
                    +---------------------------------------+
                    | lib/youtube-publish.ts (Dispatcher)   |
                    | +-- publishRecordToYouTube()          |
                    | +-- publishRecordToInstagram()        |
                    +---------------------------------------+
