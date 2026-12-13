import { WarpFieldBackground } from "@/src/shaders/warp-field/WarpFieldBackground";

export default function WarpShowcasePage() {
  return (
    <main style={{ minHeight: "100vh", background: "#050912", color: "#eef6f8", padding: "32px", fontFamily: "Arial, sans-serif" }}>
      <h1 style={{ fontSize: "clamp(28px, 5vw, 52px)", marginBottom: 8 }}>YouTubeAuto AI motion system</h1>
      <p style={{ color: "#9aabb8", marginBottom: 28 }}>Original ThreeUI Warp Field variants, tuned to the YouTubeAuto visual palette.</p>
      <section style={{ position: "relative", height: "42vh", minHeight: 300, overflow: "hidden", borderRadius: 18, border: "1px solid #1b4851", marginBottom: 24 }}>
        <WarpFieldBackground className="yta-warp-letters" variant="letters" speed={15.0} streakOpacity={0.60} tileOpacity={0.90} fov={75} hue={155} saturation={1.0} brightness={1.0} />
        <div style={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", textAlign: "center", pointerEvents: "none", textShadow: "0 2px 16px #000" }}><h2 style={{ fontSize: 36 }}>LETTER STORM</h2><p>Ideas into videos. Faster.</p></div>
      </section>
      <section style={{ position: "relative", height: "42vh", minHeight: 300, overflow: "hidden", borderRadius: 18, border: "1px solid #1b4851" }}>
        <WarpFieldBackground className="yta-warp-streaks" speed={15.0} streakOpacity={0.60} tileOpacity={0.90} fov={75} hue={155} saturation={1.0} brightness={1.0} />
        <div style={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", textAlign: "center", pointerEvents: "none", textShadow: "0 2px 16px #000" }}><h2 style={{ fontSize: 36 }}>WARP FIELD</h2><p>Automate your YouTube workflow.</p></div>
      </section>
    </main>
  );
}
