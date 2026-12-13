KAGE VISUAL REFINEMENT PATCH

This patch changes only:
  public/landing-pages/kage.html

It keeps app/page.tsx and the KageLandingPage iframe wrapper unchanged.
It preserves the original Kage imagery, Japanese garden styling, red/black
palette, content, links and existing animation scripts.

Refinements:
- clearer hero text / preview separation
- improved workspace card framing and label contrast
- softened decorative foreground so content reads more clearly
- consistent section content width
- balanced footer columns and responsive tablet/mobile layouts
- reduced-motion support for the hero preview

Apply from PowerShell (adjust project path if your active folder differs):

$project = "$env:USERPROFILE\--you-tubeautoaiproductdesign-4"
$patch = "$env:USERPROFILE\Downloads\YouTubeAuto-Kage-Visual-Refinement.zip"
$target = Join-Path $project "public\landing-pages\kage.html"
Copy-Item $target "$target.before-visual-refinement.bak" -Force
Expand-Archive -LiteralPath $patch -DestinationPath $project -Force

Then refresh localhost:3000 with Ctrl+F5.
