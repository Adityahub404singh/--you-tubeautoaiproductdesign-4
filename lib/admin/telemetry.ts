export type AdminUser = {
  id: string;
  name?: string | null;
  email: string;
  role?: string | null;
  plan?: string | null;
  createdAt: string;
};

export type AdminVideo = {
  id: string;
  title: string;
  status: string;
  userId: string;
  createdAt: string;
};

export type AdminSocialAccount = {
  id: string;
  provider: string;
  accountName?: string | null;
  isConnected: boolean;
  userId?: string;
  user?: { email?: string | null };
};

export type AdminIncident = {
  id: string;
  platform: string;
  type: string;
  severity: string;
  status: string;
  autopilotPaused: boolean;
  details: string;
  createdAt: string;
};

export type AdminOverviewResponse = {
  ok: boolean;
  generatedAt: string;
  summary: {
    totalUsers: number;
    totalVideos: number;
    pendingApprovals: number;
    publishedVideos: number;
    failedVideos: number;
    connectedYouTube: number;
    connectedInstagram: number;
    openIncidents: number;
    pausedPlatforms: number;
    revenueInr: number;
    avgVideosPerUser: number;
  };
  planCounts: Record<string, number>;
  statusCounts: Record<string, number>;
  videoCountByUser: Record<string, number>;
  users: AdminUser[];
  videos: AdminVideo[];
  socialAccounts: AdminSocialAccount[];
  incidents: AdminIncident[];
  emailConfigured: boolean;
  error?: string;
};

export const PLAN_TIERS = ["free", "starter", "creator", "pro", "business"] as const;

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `\u20B9${safe.toLocaleString("en-IN")}`;
}

export function formatLabel(value?: string | null): string {
  if (!value) return "unknown";
  return value.replace(/[_-]+/g, " ").trim();
}

export function downloadJson(filename: string, payload: unknown): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadUsersCsv(filename: string, users: AdminUser[], counts: Record<string, number>): void {
  if (typeof window === "undefined") return;
  const headers = ["id", "name", "email", "role", "plan", "videos", "createdAt"];
  const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    headers.join(","),
    ...users.map((u) =>
      [u.id, u.name || "", u.email, u.role || "user", u.plan || "free", counts[u.id] || 0, u.createdAt]
        .map(escape)
        .join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
