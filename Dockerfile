FROM node:20-bookworm-slim
RUN apt-get update && apt-get install -y ffmpeg python3 curl ca-certificates && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp && chmod a+rx /usr/local/bin/yt-dlp && /usr/local/bin/yt-dlp -U || true && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install
COPY . .
RUN npx prisma generate && pnpm build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "start"]