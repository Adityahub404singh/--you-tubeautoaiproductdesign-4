export const PUBLISH_STATES = ["draft", "preview", "approved", "scheduled", "publishing", "published", "failed"];
const allowed = {
  draft: ["preview"], preview: ["draft", "approved"], approved: ["scheduled", "publishing"],
  scheduled: ["publishing", "approved"], publishing: ["published", "failed"], failed: ["approved"], published: [],
};

export function canTransitionPublishState(from, to) { return Boolean(allowed[from]?.includes(to)); }

export function assertPublishApproval(record, { platform, videoUrl }) {
  if (!record || record.platform !== platform || !record.userApproved || !["approved", "scheduled"].includes(record.state)) return { approved: false, reason: "explicit_user_approval_required" };
  let metadata;
  try { metadata = typeof record.metadataJson === "string" ? JSON.parse(record.metadataJson) : record.metadata; }
  catch { return { approved: false, reason: "publish_metadata_invalid" }; }
  if (metadata?.videoUrl !== videoUrl) return { approved: false, reason: "approved_video_mismatch" };
  return { approved: true, metadata };
}

export function assertAdminApproval({ role, confirmed }) {
  return role === "admin" && confirmed === true
    ? { approved: true, reason: null }
    : { approved: false, reason: "explicit_admin_approval_required" };
}
