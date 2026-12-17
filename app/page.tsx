
import { LandingStyles } from "@/components/landing/landing-styles"
import { AutoSlideShowcase } from "@/components/landing/auto-slide-showcase"
import { SocialImpactHub } from "@/components/landing/social-impact-hub"
import { ProVfxEngine } from "@/components/landing/pro-vfx-engine"
import { CreatorSimulator } from "@/components/landing/creator-simulator"
import { ProAssetsShowcase } from "@/components/landing/pro-assets-showcase"
import { VfxBackdrop } from "@/components/landing/vfx-backdrop"
import { MotivationReel } from "@/components/landing/motivation-reel"
import { Header } from "@/components/landing/header"
import { Hero } from "@/components/landing/hero"
import { Earn } from "@/components/landing/earn"
import { Platforms } from "@/components/landing/platforms"
import { Workflow } from "@/components/landing/workflow"
import { UploadPreview } from "@/components/landing/upload-preview"
import { Features } from "@/components/landing/features"
import { FirstWeek } from "@/components/landing/first-week"
import { HowItWorks } from "@/components/landing/how-it-works"
import { Pricing } from "@/components/landing/pricing"
import { FAQ } from "@/components/landing/faq"
import { CTA } from "@/components/landing/cta"
import { Footer } from "@/components/landing/footer"
import { StickyCTA } from "@/components/landing/sticky-cta"

// Display font for headings. Body text keeps your site's font.
const sora = { className: "font-sans", variable: "--font-sora" };

export default function Home() {
  return (
    <div className={`${sora.variable} la-root min-h-screen bg-background text-foreground`}>
      <LandingStyles />
      <ProVfxEngine />
      <VfxBackdrop />
      <div className="la-progress-bar" aria-hidden="true" />
      <Header />
      <main>
        <Hero />
        <AutoSlideShowcase />
        <div className="la-marquee-wrap" aria-label="Platform capabilities">
          <div className="la-marquee-track">
            {[
              "AI Video Generator",
              "Auto-Clip Viral Shorts",
              "YouTube + Instagram Sync",
              "50+ AI Voices",
              "30-Day Auto-Pilot Calendar",
              "16:9 & 9:16 Auto-Resize",
              "Hindi & English Subtitles",
              "Zero Editing Needed",
              "AI Video Generator",
              "Auto-Clip Viral Shorts",
              "YouTube + Instagram Sync",
              "50+ AI Voices",
              "30-Day Auto-Pilot Calendar",
              "16:9 & 9:16 Auto-Resize",
              "Hindi & English Subtitles",
              "Zero Editing Needed",
            ].map((item, i) => (
              <span key={i} className="la-marquee-pill">
                <span className="la-marquee-dot" />
                {item}
              </span>
            ))}
          </div>
        </div>
        <MotivationReel />
        <ProAssetsShowcase />
        <Earn />
        <SocialImpactHub />
        <Platforms />
        <Workflow />
        <UploadPreview />
        <Features />
        <FirstWeek />
        <HowItWorks />
        <CreatorSimulator />
        <Pricing />
        <FAQ />
        <CTA />
      </main>
      <Footer />
      <StickyCTA />
    </div>
  )
}
