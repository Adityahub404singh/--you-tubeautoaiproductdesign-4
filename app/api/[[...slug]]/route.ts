import * as h0 from "@/app/_api_handlers/payments/razorpay/verify/route";
import * as h1 from "@/app/_api_handlers/auth/instagram/callback/route";
import * as h2 from "@/app/_api_handlers/auth/youtube/disconnect/route";
import * as h3 from "@/app/_api_handlers/autopilot/face-upload/route";
import * as h4 from "@/app/_api_handlers/payments/create-order/route";
import * as h5 from "@/app/_api_handlers/studio/assets/import/route";
import * as h6 from "@/app/_api_handlers/autopilot/blueprint/route";
import * as h7 from "@/app/_api_handlers/youtube/retry-queue/route";
import * as h8 from "@/app/_api_handlers/autopilot/settings/route";
import * as h9 from "@/app/_api_handlers/autopilot/analyze/route";
import * as h10 from "@/app/_api_handlers/instagram/connect/route";
import * as h11 from "@/app/_api_handlers/instagram/prepare/route";
import * as h12 from "@/app/_api_handlers/payments/razorpay/route";
import * as h13 from "@/app/_api_handlers/studio/publishing/route";
import * as h14 from "@/app/_api_handlers/hypit/references/route";
import * as h15 from "@/app/_api_handlers/instagram/status/route";
import * as h16 from "@/app/_api_handlers/instagram/upload/route";
import * as h17 from "@/app/_api_handlers/studio/providers/route";
import * as h18 from "@/app/_api_handlers/youtube/callback/route";
import * as h19 from "@/app/_api_handlers/hypit/auto-clip/route";
import * as h20 from "@/app/_api_handlers/hypit/workspace/route";
import * as h21 from "@/app/_api_handlers/storage/cleanup/route";
import * as h22 from "@/app/_api_handlers/studio/projects/route";
import * as h23 from "@/app/_api_handlers/studio/schedule/route";
import * as h24 from "@/app/_api_handlers/videos/generate/route";
import * as h25 from "@/app/_api_handlers/auth/instagram/route";
import * as h26 from "@/app/_api_handlers/cron/autopilot/route";
import * as h27 from "@/app/_api_handlers/storage/upload/route";
import * as h28 from "@/app/_api_handlers/studio/catalog/route";
import * as h29 from "@/app/_api_handlers/studio/renders/route";
import * as h30 from "@/app/_api_handlers/video/generate/route";
import * as h31 from "@/app/_api_handlers/youtube/status/route";
import * as h32 from "@/app/_api_handlers/youtube/upload/route";
import * as h33 from "@/app/_api_handlers/auth/callback/route";
import * as h34 from "@/app/_api_handlers/autopilot/run/route";
import * as h35 from "@/app/_api_handlers/studio/trends/route";
import * as h36 from "@/app/_api_handlers/voice-preview/route";
import * as h37 from "@/app/_api_handlers/admin/review/route";
import * as hAdminOverview from "@/app/_api_handlers/admin/overview/route";
import * as hAdminUsers from "@/app/_api_handlers/admin/users/route";
import * as hAdminIncidents from "@/app/_api_handlers/admin/incidents/route";
import * as h38 from "@/app/_api_handlers/auth/youtube/route";
import * as h39 from "@/app/_api_handlers/hypit/status/route";
import * as h40 from "@/app/_api_handlers/auth/signup/route";
import * as h41 from "@/app/_api_handlers/db/channels/route";
import * as h42 from "@/app/_api_handlers/studio/cron/route";
import * as h43 from "@/app/_api_handlers/auth/login/route";
import * as h44 from "@/app/_api_handlers/email/send/route";
import * as h45 from "@/app/_api_handlers/email/test/route";
import * as h46 from "@/app/_api_handlers/studio/seo/route";
import * as h47 from "@/app/_api_handlers/db/videos/route";
import * as h48 from "@/app/_api_handlers/debug/env/route";
import * as h49 from "@/app/_api_handlers/instagram/route";
import * as h50 from "@/app/_api_handlers/thumbnail/route";
import * as h51 from "@/app/_api_handlers/voiceover/route";
import * as h52 from "@/app/_api_handlers/ai-image/route";
import * as h53 from "@/app/_api_handlers/db/users/route";
import * as h54 from "@/app/_api_handlers/youtube/route";
import * as h55 from "@/app/_api_handlers/videos/[videoId]/quality-analysis/route";
import * as h56 from "@/app/_api_handlers/hypit/references/[id]/video/route";
import * as h57 from "@/app/_api_handlers/studio/renders/[jobId]/route";
import * as h58 from "@/app/_api_handlers/storage/thumbnails/[...path]/route";
import * as h59 from "@/app/_api_handlers/storage/videos/[...path]/route";
import * as h60 from "@/app/_api_handlers/storage/audio/[...path]/route";
import * as h61 from "@/app/_api_handlers/auth/[...nextauth]/route";
import { NextRequest, NextResponse } from "next/server";

const ROUTES = [
  { re: new RegExp("^payments/razorpay/verify$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h0 },
  { re: new RegExp("^auth/instagram/callback$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h1 },
  { re: new RegExp("^auth/youtube/disconnect$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h2 },
  { re: new RegExp("^autopilot/face-upload$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h3 },
  { re: new RegExp("^payments/create-order$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h4 },
  { re: new RegExp("^studio/assets/import$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h5 },
  { re: new RegExp("^autopilot/blueprint$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h6 },
  { re: new RegExp("^youtube/retry-queue$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h7 },
  { re: new RegExp("^autopilot/settings$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h8 },
  { re: new RegExp("^autopilot/analyze$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h9 },
  { re: new RegExp("^instagram/connect$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h10 },
  { re: new RegExp("^instagram/prepare$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h11 },
  { re: new RegExp("^payments/razorpay$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h12 },
  { re: new RegExp("^studio/publishing$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h13 },
  { re: new RegExp("^hypit/references$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h14 },
  { re: new RegExp("^instagram/status$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h15 },
  { re: new RegExp("^instagram/upload$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h16 },
  { re: new RegExp("^studio/providers$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h17 },
  { re: new RegExp("^youtube/callback$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h18 },
  { re: new RegExp("^hypit/auto-clip$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h19 },
  { re: new RegExp("^hypit/workspace$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h20 },
  { re: new RegExp("^storage/cleanup$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h21 },
  { re: new RegExp("^studio/projects$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h22 },
  { re: new RegExp("^studio/schedule$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h23 },
  { re: new RegExp("^videos/generate$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h24 },
  { re: new RegExp("^auth/instagram$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h25 },
  { re: new RegExp("^cron/autopilot$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h26 },
  { re: new RegExp("^storage/upload$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h27 },
  { re: new RegExp("^studio/catalog$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h28 },
  { re: new RegExp("^studio/renders$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h29 },
  { re: new RegExp("^video/generate$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h30 },
  { re: new RegExp("^youtube/status$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h31 },
  { re: new RegExp("^youtube/upload$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h32 },
  { re: new RegExp("^auth/callback$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h33 },
  { re: new RegExp("^autopilot/run$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h34 },
  { re: new RegExp("^studio/trends$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h35 },
  { re: new RegExp("^voice-preview$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h36 },
  { re: new RegExp("^admin/review$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h37 },
  { re: new RegExp("^admin/overview$"), names: [] as Array<{ n: string; rest: boolean }>, mod: hAdminOverview },
  { re: new RegExp("^admin/users$"), names: [] as Array<{ n: string; rest: boolean }>, mod: hAdminUsers },
  { re: new RegExp("^admin/incidents$"), names: [] as Array<{ n: string; rest: boolean }>, mod: hAdminIncidents },
  { re: new RegExp("^auth/youtube$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h38 },
  { re: new RegExp("^hypit/status$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h39 },
  { re: new RegExp("^auth/signup$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h40 },
  { re: new RegExp("^db/channels$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h41 },
  { re: new RegExp("^studio/cron$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h42 },
  { re: new RegExp("^auth/login$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h43 },
  { re: new RegExp("^email/send$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h44 },
  { re: new RegExp("^email/test$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h45 },
  { re: new RegExp("^studio/seo$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h46 },
  { re: new RegExp("^db/videos$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h47 },
  { re: new RegExp("^debug/env$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h48 },
  { re: new RegExp("^instagram$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h49 },
  { re: new RegExp("^thumbnail$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h50 },
  { re: new RegExp("^voiceover$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h51 },
  { re: new RegExp("^ai-image$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h52 },
  { re: new RegExp("^db/users$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h53 },
  { re: new RegExp("^youtube$"), names: [] as Array<{ n: string; rest: boolean }>, mod: h54 },
  { re: new RegExp("^videos/([^/]+)/quality-analysis$"), names: [{"n":"videoId","rest":false}], mod: h55 },
  { re: new RegExp("^hypit/references/([^/]+)/video$"), names: [{"n":"id","rest":false}], mod: h56 },
  { re: new RegExp("^studio/renders/([^/]+)$"), names: [{"n":"jobId","rest":false}], mod: h57 },
  { re: new RegExp("^storage/thumbnails/(.+)$"), names: [{"n":"path","rest":true}], mod: h58 },
  { re: new RegExp("^storage/videos/(.+)$"), names: [{"n":"path","rest":true}], mod: h59 },
  { re: new RegExp("^storage/audio/(.+)$"), names: [{"n":"path","rest":true}], mod: h60 },
  { re: new RegExp("^auth/(.+)$"), names: [{"n":"nextauth","rest":true}], mod: h61 },
];

async function dispatch(req: NextRequest) {
  const full = new URL(req.url).pathname.replace(/^\/api\/?/, "");
  for (const r of ROUTES) {
    const m = full.match(r.re);
    if (!m) continue;
    const fn = (r.mod as Record<string, any>)[req.method];
    if (!fn) return NextResponse.json({ error: "Method Not Allowed" }, { status: 405 });
    const params: Record<string, any> = {};
    r.names.forEach((p, idx) => {
      params[p.n] = p.rest ? m[idx + 1].split("/") : m[idx + 1];
    });
    return fn(req, { params: Promise.resolve(params) });
  }
  return NextResponse.json({ error: "Not Found" }, { status: 404 });
}

export const GET = dispatch;
export const POST = dispatch;
export const PUT = dispatch;
export const PATCH = dispatch;
export const DELETE = dispatch;
export const OPTIONS = dispatch;
export const HEAD = dispatch;


