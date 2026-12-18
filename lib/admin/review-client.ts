export type AdminDecision = "approved" | "rejected" | "changes_required" | "hold";

export async function submitAdminReview(params: {
  targetId: string;
  decision: AdminDecision;
  affectedSection?: "Video" | "Audio" | "Thumbnail" | "Caption";
  reason?: string;
}) {
  const res = await fetch("/api/admin/review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      targetType: "video",
      targetId: params.targetId,
      decision: params.decision,
      affectedSection: params.affectedSection || "Video",
      reason: params.reason || "",
    }),
  });
  return res.json();
}

export async function fetchAdminReviewQueue() {
  const res = await fetch("/api/admin/review", { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}
