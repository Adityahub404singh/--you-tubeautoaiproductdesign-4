import { fileURLToPath } from "url";
import { dirname } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import("next").NextConfig} */
const nextConfig = {
  turbopack: {
    root: __dirname,
  },

  serverExternalPackages: [
    "@prisma/adapter-libsql",
    "@libsql/client",
    "libsql",
    "ffmpeg-static",
    "ffprobe-static",
  ],

  outputFileTracingIncludes: {
    "/api/[[...slug]]": [
      "./node_modules/ffmpeg-static/**/*",
      "./node_modules/ffprobe-static/bin/linux/x64/**/*",
    ],
  },

  async headers() {
    return [
      {
        source: "/storage/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000" },
        ],
      },
    ];
  },

  async rewrites() {
    return [
      {
        source: "/storage/:path*",
        destination: "/api/storage/:path*",
      },
    ];
  },
};

export default nextConfig;


