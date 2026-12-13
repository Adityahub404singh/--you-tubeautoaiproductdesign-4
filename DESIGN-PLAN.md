# Finalized design direction

**Style:** Cinematic 3D Fusion  
**Motion:** Immersive  
**Palette:** Electric blue + cyan + restrained violet on midnight navy/black

## Experience map

1. **Hero / creation engine** — oversized editorial headline, Three.js hyperspace field, floating glass workspace HUDs, perspective preview plane, pointer tilt.
2. **Creator stack intro** — cinematic editorial transition with the AI studio reference.
3. **Feature system** — six glass panels with depth, cyan edge lighting and hover lift.
4. **Showcase gallery** — four video/workspace concepts using the supplied local images with 3D perspective.
5. **Workflow** — five clear stages from channel connection to iteration.
6. **Creator interlude** — rotating orbit/ring motif around the workflow core.
7. **Product stories** — interactive carousel; content is explicitly illustrative.
8. **Pricing** — four retained plans with the Pro tier visually elevated.
9. **FAQ** — expandable questions.
10. **Final CTA and footer** — cinematic close with existing account/contact links.

## 3D and motion layers

- WebGL WarpField renderer remains the real Three.js canvas effect in the hero.
- CSS 3D transforms provide layered depth for image plates, glass HUDs, feature panels, showcase media and pricing panels.
- Rotating orbital rings, drifting particles and floating local image plates form a full-page atmosphere.
- Pointer movement updates perspective and parallax variables; page scroll updates the atmosphere's depth shift.
- Mobile reduces the amount of movement and hides the small floating HUDs; reduced-motion preferences disable continuous animation.

## Supplied image mapping

- `ai-studio-interface.jpg` — hero/intro and atmosphere.
- `vireon-landing.jpg` — features background.
- `creator-dashboard.jpg` — creator interlude, pricing and atmosphere.
- `novacut-workspace.jpg` — showcase and hero media surface.
- `editor-premiere.jpg` — workflow background and atmosphere.
- `cinematic-editor.jpg` — global atmosphere, showcase and FAQ.

## Scope guardrails

Only `/` and its dedicated component/style/shader/image assets are in this patch. The app layout is intentionally not replaced; add the two CSS imports while preserving all existing providers. Authentication, API routes, Prisma, billing and dashboard pages are not included in the ZIP.
