const css = `
/* ===== Landing page styles. Rendered inline so they always load. ===== */
.la-root {
  --la-red: #ff2d3d; --la-pink: #ff3d8b; --la-orange: #ff8a3d;
  --la-line: rgba(255,255,255,0.1);
  --la-display: var(--font-display), ui-sans-serif, system-ui, sans-serif;
}
.la-root h1, .la-root h2 { font-family: var(--la-display); letter-spacing: -0.035em; }
.la-root h3 { font-family: var(--la-display); letter-spacing: -0.02em; }
@media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }

/* ---------- Header ---------- */
.la-nav { display: none; align-items: center; gap: 2rem; }
@media (min-width: 768px) { .la-nav { display: flex; } }
.la-navlink { position: relative; padding: 0.25rem 0; }
.la-navlink::after {
  content: ""; position: absolute; left: 0; right: 0; bottom: -2px; height: 2px; border-radius: 2px;
  background: linear-gradient(90deg, #ff2d3d, #ff3d8b); transform: scaleX(0); transform-origin: left; transition: transform 0.25s ease;
}
.la-navlink:hover::after { transform: scaleX(1); }
.la-from-sm { display: none; }
@media (min-width: 640px) { .la-from-sm { display: inline-flex; } }
.la-below-md { display: inline-flex; }
@media (min-width: 768px) { .la-below-md { display: none; } }
.la-mobile-panel { display: block; }
@media (min-width: 768px) { .la-mobile-panel { display: none; } }
.la-announce {
  background: linear-gradient(90deg, #d91616, #ff3d6e 60%, #ff7a3d); color: #fff; font-size: 0.875rem; font-weight: 500;
  text-align: center; padding: 0.55rem 1rem;
}
.la-announce a { color: #fff; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; margin-left: 0.25rem; }

/* ---------- Buttons ---------- */
.la-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; font-weight: 700; line-height: 1.2;
  border-radius: 0.8rem; text-decoration: none; white-space: nowrap; cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.25s ease, background-position 0.4s ease, background-color 0.2s ease;
}
.la-btn:focus-visible { outline: 3px solid rgba(255,120,130,0.9); outline-offset: 3px; }
.la-btn-primary {
  position: relative; overflow: hidden; color: #fff; padding: 0.9rem 1.55rem;
  background: linear-gradient(120deg, #ff1f2d, #ff3d8b 55%, #ff8a3d); background-size: 180% 100%;
  box-shadow: 0 12px 32px -12px rgba(255,45,61,0.8), inset 0 1px 0 rgba(255,255,255,0.35);
}
.la-btn-primary:hover { background-position: 100% 0; transform: translateY(-2px); box-shadow: 0 18px 42px -12px rgba(255,45,61,0.95), inset 0 1px 0 rgba(255,255,255,0.4); }
.la-btn-primary:active { transform: translateY(0) scale(0.98); }
.la-btn-primary::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; transform: translateX(-130%);
  background: linear-gradient(100deg, transparent 35%, rgba(255,255,255,0.5) 50%, transparent 65%);
}
.la-btn-outline {
  padding: 0.9rem 1.55rem; color: inherit; background: rgba(255,255,255,0.03);
  border: 1px solid color-mix(in srgb, currentColor 28%, transparent);
}
.la-btn-outline:hover { background: color-mix(in srgb, currentColor 10%, transparent); transform: translateY(-2px); }
.la-btn-lg { padding: 1.1rem 1.9rem; font-size: 1.08rem; border-radius: 0.95rem; }
.la-btn-sm { padding: 0.55rem 1rem; font-size: 0.875rem; border-radius: 0.65rem; }
.la-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; }
.la-actions-center { justify-content: center; }

/* ---------- "Go to sign up" pointer ---------- */
.la-pointer { display: inline-flex; flex-direction: column; align-items: center; gap: 0.1rem; color: #ff7d88; font-weight: 800; font-size: 0.85rem; }
.la-pointer-label {
  padding: 0.25rem 0.8rem; border-radius: 9999px; background: rgba(255,45,61,0.14); border: 1px solid rgba(255,80,90,0.5);
}
.la-pointer-arrow { width: 1.7rem; height: 1.7rem; stroke-width: 2.6; }
.la-primary-wrap { display: flex; flex-direction: column; align-items: center; gap: 0.3rem; }
.la-hero-actions { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: center; gap: 0.9rem; }

/* ---------- Surfaces ---------- */
.la-card-hot {
  border: 1px solid rgba(255,70,80,0.35);
  background: linear-gradient(180deg, rgba(255,45,61,0.1), rgba(255,45,61,0.02));
  box-shadow: 0 24px 60px -34px rgba(255,45,61,0.55);
}
.la-hover { transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease; }
.la-hover:hover { transform: translateY(-4px); border-color: rgba(255,90,100,0.7); box-shadow: 0 24px 50px -24px rgba(255,45,61,0.6); }
.la-icon-hot {
  display: flex; align-items: center; justify-content: center; width: 2.75rem; height: 2.75rem; border-radius: 0.8rem;
  color: #ff6670; background: rgba(255,45,61,0.13); border: 1px solid rgba(255,80,90,0.25);
}
.la-badge-hot {
  display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.45rem 1rem; border-radius: 9999px; font-size: 0.875rem; font-weight: 600;
  border: 1px solid rgba(255,80,90,0.45); background: rgba(255,45,61,0.1);
}
.la-dot { width: 0.5rem; height: 0.5rem; border-radius: 9999px; background: #ff3b3b; }
.la-grad { background: linear-gradient(90deg, #ff3b3b, #ff4d8d 55%, #ff9a3d); -webkit-background-clip: text; background-clip: text; color: transparent; }

/* ---------- Hero ---------- */
.la-hero { position: relative; isolation: isolate; overflow: hidden; }
.la-hero::before {
  content: ""; position: absolute; inset: 0; z-index: -2; pointer-events: none;
  background:
    radial-gradient(55% 50% at 50% -5%, rgba(255,45,61,0.38), transparent 70%),
    radial-gradient(35% 35% at 88% 28%, rgba(255,61,139,0.2), transparent 70%),
    radial-gradient(35% 35% at 10% 32%, rgba(255,138,61,0.14), transparent 70%);
}
.la-hero::after {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background-image: linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px);
  background-size: 56px 56px;
  -webkit-mask-image: radial-gradient(70% 60% at 50% 18%, #000, transparent 78%);
  mask-image: radial-gradient(70% 60% at 50% 18%, #000, transparent 78%);
}
.la-steps3 { display: grid; gap: 0.75rem; grid-template-columns: minmax(0, 1fr); }
@media (min-width: 768px) { .la-steps3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }

.la-window {
  border: 1px solid var(--la-line); border-radius: 1.25rem; overflow: hidden;
  background: linear-gradient(180deg, rgba(255,255,255,0.065), rgba(255,255,255,0.02));
  box-shadow: 0 40px 90px -40px rgba(255,45,61,0.45);
}
.la-window-bar { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem 1rem; border-bottom: 1px solid var(--la-line); font-size: 0.8rem; }
.la-win-dots { display: inline-flex; gap: 0.35rem; }
.la-win-dots i { display: block; width: 0.6rem; height: 0.6rem; border-radius: 9999px; background: rgba(255,255,255,0.22); }
.la-win-dots i:first-child { background: #ff5f57; } .la-win-dots i:nth-child(2) { background: #febc2e; } .la-win-dots i:nth-child(3) { background: #28c840; }
.la-queue-row { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem 1rem; border-bottom: 1px solid var(--la-line); }
.la-queue-row > span.la-q-icon { display: flex; width: 2rem; height: 2rem; align-items: center; justify-content: center; border-radius: 0.55rem; background: rgba(255,255,255,0.07); flex-shrink: 0; }
.la-queue-text { min-width: 0; flex: 1; }
.la-queue-text b { display: block; font-size: 0.875rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.la-queue-text small { font-size: 0.75rem; opacity: 0.65; }
.la-chip { font-size: 0.72rem; font-weight: 800; padding: 0.2rem 0.6rem; border-radius: 9999px; white-space: nowrap; }
.la-chip-ok { background: rgba(34,197,94,0.16); color: #4ade80; }
.la-chip-wait { background: rgba(251,191,36,0.16); color: #fbbf24; }

.la-preview-grid { display: grid; gap: 1rem; grid-template-columns: minmax(0, 1fr); padding: 1rem; }
@media (min-width: 768px) { .la-preview-grid { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); } }
.la-frame {
  position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: 0.65rem;
  background: linear-gradient(135deg, rgba(255,45,61,0.16), rgba(255,61,139,0.08) 60%, rgba(255,255,255,0.04));
  border: 1px solid color-mix(in srgb, currentColor 14%, transparent);
}
.la-frame-yt { aspect-ratio: 16 / 9; width: 100%; }
.la-frame-ig { aspect-ratio: 9 / 16; width: 8rem; margin-inline: auto; }
@media (min-width: 768px) { .la-frame-ig { width: 9rem; } }
.la-play { display: flex; align-items: center; justify-content: center; width: 3.5rem; height: 3.5rem; border-radius: 9999px; border: 2px solid currentColor; background: rgba(0,0,0,0.25); }
.la-play svg { margin-left: 3px; }
.la-play-sm { width: 2.5rem; height: 2.5rem; }
.la-bar { position: absolute; left: 0.75rem; right: 0.75rem; bottom: 0.75rem; height: 4px; border-radius: 9999px; background: color-mix(in srgb, currentColor 20%, transparent); }
.la-bar > span { display: block; height: 100%; width: 35%; border-radius: inherit; background: linear-gradient(90deg, #ff2d3d, #ff3d8b); }

/* ---------- Sections ---------- */
.la-steps { display: grid; gap: 1rem; grid-template-columns: minmax(0, 1fr); }
@media (min-width: 640px) { .la-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 1024px) { .la-steps { grid-template-columns: repeat(5, minmax(0, 1fr)); } }
.la-flow { display: grid; gap: 1rem; grid-template-columns: minmax(0, 1fr); }
@media (min-width: 640px) { .la-flow { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 1024px) { .la-flow { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.la-grid-4 { display: grid; gap: 1rem; grid-template-columns: minmax(0, 1fr); }
@media (min-width: 640px) { .la-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 1024px) { .la-grid-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); } }

.la-sectioncta {
  max-width: 64rem; margin: 3rem auto 0; padding: 1.5rem; border-radius: 1.1rem;
  display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 1.25rem;
}
@media (min-width: 768px) { .la-sectioncta { flex-direction: row; align-items: center; padding: 1.75rem 2rem; } }
.la-cta-col { display: flex; flex-direction: column; align-items: flex-start; gap: 0.35rem; }
@media (min-width: 768px) { .la-cta-col { align-items: center; } }

/* Mobile sticky bar */
.la-sticky {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 60; display: flex; gap: 0.5rem; padding: 0.75rem;
  background: rgba(10,10,10,0.94); backdrop-filter: blur(10px); border-top: 1px solid rgba(255,255,255,0.12);
}
.la-sticky .la-btn { flex: 1; padding: 0.85rem 0.5rem; }
@media (min-width: 768px) { .la-sticky { display: none; } }
.la-footer-pad { padding-bottom: 6rem; }
@media (min-width: 768px) { .la-footer-pad { padding-bottom: 3rem; } }

/* ---------- Motion (only if the person allows it) ---------- */
@media (prefers-reduced-motion: no-preference) {
  .la-btn-primary::after { animation: la-shine 3.6s ease-in-out infinite; }
  .la-nudge { animation: la-nudge 1.2s ease-in-out infinite; }
  .la-btn:hover .la-nudge { animation-duration: 0.55s; }
  .la-pointer-arrow { animation: la-bob 1.1s ease-in-out infinite; }
  .la-dot { animation: la-pulse 1.6s ease-in-out infinite; }
  .la-rise { animation: la-rise 0.75s cubic-bezier(0.2, 0.7, 0.2, 1) both; animation-delay: var(--d, 0s); }
  .la-q { animation: la-q 9s ease-in-out infinite; animation-delay: var(--d, 0s); }
}
@keyframes la-shine { 0%, 55% { transform: translateX(-130%); } 100% { transform: translateX(130%); } }
@keyframes la-nudge { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(6px); } }
@keyframes la-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(6px); } }
@keyframes la-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(255,59,59,0.6); } 50% { box-shadow: 0 0 0 6px rgba(255,59,59,0); } }
@keyframes la-rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
@keyframes la-q { 0% { opacity: 0; transform: translateY(8px); } 8%, 88% { opacity: 1; transform: translateY(0); } 100% { opacity: 0; } }
`

export function LandingStyles() {
  return <style dangerouslySetInnerHTML={{ __html: css }} />
}
