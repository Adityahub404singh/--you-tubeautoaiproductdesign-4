YouTubeAuto.ai — Kage landing page refinement

This update keeps the original Kage temple / moon / garden scene and improves the actual page system rather than replacing the art direction.

Changes in public/landing-pages/kage.html:
- Readability pass: larger body copy, section headings, card titles, FAQ text, pricing details, nav labels and footer links.
- Consistent vertical rhythm, content widths, card padding, grid gaps and responsive breakpoints.
- Added clear keyboard focus and hover states.
- Added direct "Open in workspace" actions to capability, automation, creator-format, creative-control, workspace and workflow cards.
- Connected those actions to existing routes: /dashboard/new-prompt, /dashboard/channels, /dashboard/my-videos, /dashboard/calendar, /dashboard/autopilot, /dashboard/settings.
- Pricing actions continue to /signup or /upgrade; login/signup/contact/footer links use the top-level app routes.
- FAQ accordion is exclusive: opening one answer closes the previously open answer.
- Existing Kage Three.js scene, source assets, page sections, motion and navigation remain in place.

No backend, auth, dashboard, API, database or billing implementation was changed. The plan prices/features shown in the landing page should be checked against live billing settings before production use.

Run:
  npm install
  npm run dev
  npm run build

Browser testing and a full Next.js production build still need to be run in the local environment with the project's dependencies and environment variables.
