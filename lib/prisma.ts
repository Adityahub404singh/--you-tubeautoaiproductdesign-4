import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import path from "path";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient(): PrismaClient {
  const configuredUrl = (process.env.DATABASE_URL || "").trim();

  if (configuredUrl.startsWith("postgresql://") || configuredUrl.startsWith("postgres://")) {
    return new PrismaClient({
      log: ["error"],
    });
  }

  const fileMatch = /^file:(.*?)(\?.*)?$/.exec(configuredUrl);
  const resolvedPath = fileMatch
    ? (path.isAbsolute(fileMatch[1])
        ? fileMatch[1]
        : path.resolve(process.cwd(), "prisma", fileMatch[1])
      ).replace(/\\/g, "/")
    : path.join(process.cwd(), "prisma", "dev.db").replace(/\\/g, "/");

  const dbUrl = configuredUrl.startsWith("libsql://")
    ? configuredUrl
    : `file:${resolvedPath}`;

  const adapter = new PrismaLibSQL({
    url: dbUrl,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });

  return new PrismaClient({
    adapter,
    log: ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}