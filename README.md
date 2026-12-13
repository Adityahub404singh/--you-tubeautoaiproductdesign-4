# Auto AI Video Creator, Story Clipper & Auto-Publisher

[![Live App](https://img.shields.io/badge/Live_App-Vercel-000?style=for-the-badge&logo=vercel)](https://v0-you-tube-auto-ai-product-design.vercel.app) [![Next.js 16](https://img.shields.io/badge/Next.js-16-000?style=for-the-badge&logo=next.js)](https://nextjs.org/) [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-336791?style=for-the-badge&logo=postgresql)](https://neon.tech/) [![FFmpeg](https://img.shields.io/badge/FFmpeg-1080p-007808?style=for-the-badge&logo=ffmpeg)](https://ffmpeg.org/)

Turn raw videos (MP4/MOV/MKV up to 500 MB) or **YouTube / Direct MP4 links** into viral, **word-by-word karaoke-captioned YouTube Shorts & Instagram Reels** on autopilot.

## Core Features
- **AI Story & Meaning Finder:** Groq LLM + Whisper + FFmpeg silence/energy detection for 15s-60s story arcs.
- **File Upload + Video Link Import:** Upload local videos or paste YouTube / direct MP4 URLs with live preview.
- **Karaoke Captions & Hook Banners:** Synchronized ASS/SRT subtitles + top hook banners.
- **Anti-Duplicate & Credit Guard:** SHA-256 file/audio fingerprinting + live YouTube Data API v3 duplicate/Content-ID audit.
- **Multi-Platform Auto-Scheduler:** Schedule & auto-publish to YouTube Shorts & Instagram Reels.

## Quick Start
```bash
pnpm install && npx prisma generate && npx prisma db push && pnpm dev
```
