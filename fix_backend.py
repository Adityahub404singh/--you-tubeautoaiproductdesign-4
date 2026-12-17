"""Project root se chalao: python fix_backend.py
Dono files tabhi badalti hain jab saare anchors mil jayein. Backup: *.bak.txt"""
import shutil, sys
from pathlib import Path

ROUTE = Path("app/_api_handlers/hypit/auto-clip/route.ts")
STORE = Path("lib/store.ts")

def load(p):
    if not p.exists():
        sys.exit(f"STOP: {p} nahi mili. Project root se chalao.")
    raw = p.read_bytes().decode("utf-8")
    return raw.replace("\r\n", "\n"), "\r\n" in raw

def rep(text, old, new, count, label):
    found = text.count(old)
    if found != count:
        sys.exit(f"STOP: {label}: {count} chahiye, {found} mile. Kuch nahi badla.")
    return text.replace(old, new)

route, route_crlf = load(ROUTE)
store, store_crlf = load(STORE)
if "isTrustedWorker" in route:
    sys.exit("Fix pehle se laga hai.")

# 1. Security: bina secret ke koi bhi kisi bhi user ban sakta tha
route = rep(route,
 'const isForwarded = request.headers.get("x-worker-forwarded") === "1" || request.headers.get("x-render-worker-proxy") === "1";',
 'const isForwarded = isTrustedWorker(request);', 2, "trust check")
route = rep(route, 'function safeId(value: string) {',
'''function isTrustedWorker(request: Request) {
  const secret = process.env.WORKER_SHARED_SECRET;
  return Boolean(secret) && request.headers.get("x-worker-secret") === secret;
}

function safeId(value: string) {''', 1, "helper")
for header, n in (('"x-worker-forwarded": "1",', 2), ('"x-render-worker-proxy": "1",', 2)):
    route = rep(route, header, header + ' "x-worker-secret": process.env.WORKER_SHARED_SECRET || "",', n, header)

# 2. Instagram bina upload ke "published" ho jata tha; dobara post bhi ho sakta tha
route = rep(route, 'if (body.action === "post-now") {',
'''if (body.action === "post-now") {
      if (existing.state === "published") {
        return NextResponse.json({ error: "Ye video pehle hi publish ho chuki hai." }, { status: 409 });
      }
      if (existing.platform !== "youtube-shorts") {
        return NextResponse.json({ error: "Instagram upload abhi connected nahi hai." }, { status: 400 });
      }''', 1, "post-now guard")

# 3. Store mein delete
store = rep(store, '  updateVideo(videoId: string, updates: Partial<Video>): void {',
'''  deleteVideo(videoId: string): void {
    const videos = this.getVideos().filter((v) => v.id !== videoId)
    localStorage.setItem("videos", JSON.stringify(videos))
  }

  updateVideo(videoId: string, updates: Partial<Video>): void {''', 1, "deleteVideo")

for p, text, crlf in ((ROUTE, route, route_crlf), (STORE, store, store_crlf)):
    shutil.copy2(p, p.with_name(p.name + ".bak.txt"))
    p.write_bytes((text.replace("\n", "\r\n") if crlf else text).encode("utf-8"))
    print("Updated", p)
