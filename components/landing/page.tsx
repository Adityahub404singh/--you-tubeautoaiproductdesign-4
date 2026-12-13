import { Sora } from "next/font/google"
import { LandingStyles } from "@/components/landing/landing-styles"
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
const sora = Sora({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display", display: "swap" })

export default function Home() {
  return (
    <div className={`${sora.variable} la-root min-h-screen bg-background text-foreground`}>
      <LandingStyles />
      <Header />
      <main>
        <Hero />
        <Earn />
        <Platforms />
        <Workflow />
        <UploadPreview />
        <Features />
        <FirstWeek />
        <HowItWorks />
        <Pricing />
        <FAQ />
        <CTA />
      </main>
      <Footer />
      <StickyCTA />
    </div>
  )
}
