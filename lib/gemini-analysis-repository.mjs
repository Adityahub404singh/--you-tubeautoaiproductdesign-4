import path from "node:path";
import { randomUUID } from "node:crypto";
import { createClient } from "@libsql/client";

function databaseConfig() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required.");
  const fileMatch = /^file:(.*?)(\?.*)?$/.exec(url);
  const normalizedUrl = fileMatch
    ? `file:${(path.isAbsolute(fileMatch[1]) ? fileMatch[1] : path.resolve(process.cwd(), "prisma", fileMatch[1])).replace(/\\/g, "/")}${fileMatch[2] || ""}`
    : url;
  return { url: normalizedUrl, ...(process.env.TURSO_AUTH_TOKEN ? { authToken: process.env.TURSO_AUTH_TOKEN } : {}) };
}

export function createAnalysisRepository(client = createClient(databaseConfig())) {
  return {
    async find(videoId, userId) {
      const result = await client.execute({ sql: 'SELECT * FROM "VideoQualityAnalysis" WHERE "videoId" = ? AND "userId" = ? LIMIT 1', args: [videoId, userId] });
      return result.rows[0] || null;
    },
    async upsert({ videoId, userId, model }) {
      const now = new Date().toISOString();
      await client.execute({
        sql: `INSERT INTO "VideoQualityAnalysis" ("id", "videoId", "userId", "status", "model", "createdAt", "updatedAt") VALUES (?, ?, ?, 'queued', ?, ?, ?)
          ON CONFLICT("videoId") DO UPDATE SET "userId"=excluded."userId", "status"='queued', "model"=excluded."model", "technicalReport"=NULL, "semanticReport"=NULL, "errorCode"=NULL, "updatedAt"=excluded."updatedAt"`,
        args: [randomUUID(), videoId, userId, model, now, now],
      });
      return this.find(videoId, userId);
    },
    async update(id, userId, values) {
      const allowed = new Set(["status", "model", "technicalReport", "semanticReport", "errorCode"]);
      const entries = Object.entries(values).filter(([key]) => allowed.has(key));
      if (!entries.length) return null;
      const columns = entries.map(([key]) => `"${key}" = ?`).join(", ");
      const args = entries.map(([, value]) => value);
      args.push(new Date().toISOString(), id, userId);
      await client.execute({ sql: `UPDATE "VideoQualityAnalysis" SET ${columns}, "updatedAt" = ? WHERE "id" = ? AND "userId" = ?`, args });
      const result = await client.execute({ sql: 'SELECT * FROM "VideoQualityAnalysis" WHERE "id" = ? AND "userId" = ? LIMIT 1', args: [id, userId] });
      return result.rows[0] || null;
    },
    async claim(id, userId) {
      const result = await client.execute({
        sql: 'UPDATE "VideoQualityAnalysis" SET "status" = \'processing\', "updatedAt" = ? WHERE "id" = ? AND "userId" = ? AND "status" = \'queued\'',
        args: [new Date().toISOString(), id, userId],
      });
      return Number(result.rowsAffected || 0) === 1;
    },
    async close() {
      await client.close();
    },
  };
}
