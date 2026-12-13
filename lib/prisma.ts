
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import path from "path";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  const configuredUrl = process.env.DATABASE_URL;
  if (!configuredUrl) {
    throw new Error("DATABASE_URL must be configured before starting the application.");
  }
  // Prisma resolves relative SQLite URLs from prisma/schema.prisma. Mirror that
  // behavior in the runtime adapter so existing prisma/dev.db data stays put.
  const fileMatch = /^file:(.*?)(\?.*)?$/.exec(configuredUrl);
  const databaseUrl = fileMatch
    ? `file:${(path.isAbsolute(fileMatch[1]) ? fileMatch[1] : path.resolve(process.cwd(), "prisma", fileMatch[1])).replace(/\\/g, "/")}${fileMatch[2] || ""}`
    : configuredUrl;

  const adapter = new PrismaLibSQL({
    url: databaseUrl,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });

  return new PrismaClient({
    adapter,
    log: ["error"],
  });
}

export const prisma =
  globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
