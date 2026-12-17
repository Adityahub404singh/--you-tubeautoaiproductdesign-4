import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Check, X } from "lucide-react"
import Link from "next/link"
import { Shell } from "./shell"
import { SectionCTA } from "./section-cta"

type Feature = { text: string; included?: boolean }

const plans: {
  name: string; price: string; period: string; description: string
  features: Feature[]; cta: string; href: string; popular: boolean; color: string
}[] = [
  {
    name: "Free", price: "₹0", period: "/month", description: "Try it with no risk",
    features: [
      { text: "10 videos per month" }, { text: "720p export quality" }, { text: "Basic AI script" },
      { text: "1 YouTube channel" }, { text: "Watermark on videos" },
      { text: "Instagram auto-post", included: false },
      { text: "Upload your own video", included: false },
      { text: "Bulk scheduling", included: false },
    ],
    cta: "Sign up free", href: "/signup", popular: false, color: "border-border",
  },
  {
    name: "Starter", price: "₹499", period: "/month", description: "For small creators",
    features: [
      { text: "20 videos per month" }, { text: "1080p export quality" }, { text: "No watermark" },
      { text: "Auto-post to YouTube + Instagram" }, { text: "Use your own sample video" },
      { text: "Basic AI voice" }, { text: "1 YouTube + 1 Instagram account" },
    ],
    cta: "Get started", href: "/upgrade", popular: false, color: "border-green-500",
  },
  {
    name: "Pro", price: "₹999", period: "/month", description: "For growing creators",
    features: [
      { text: "60 videos per month" }, { text: "Everything in Starter" },
      { text: "Premium AI voice and voice cloning" }, { text: "Turn long videos into Shorts and Reels" },
      { text: "Bulk scheduling" }, { text: "Analytics dashboard" },
      { text: "2 YouTube + 2 Instagram accounts" }, { text: "Priority support" },
    ],
    cta: "Go Pro", href: "/upgrade", popular: true, color: "border-blue-500",
  },
  {
    name: "Creator", price: "₹1999", period: "/month", description: "For agencies and heavy users",
    features: [
      { text: "150 videos per month" }, { text: "Everything in Pro" }, { text: "Fast rendering queue" },
      { text: "Priority processing" }, { text: "5 YouTube + 5 Instagram accounts" },
      { text: "Advanced analytics" }, { text: "Dedicated account manager" },
    ],
    cta: "Go Creator", href: "/upgrade", popular: false, color: "border-red-500",
  },
]

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-20 py-20 md:py-28">
      <Shell>
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <h2 className="mb-4 text-balance text-3xl font-bold md:text-4xl lg:text-5xl">Simple, transparent pricing</h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Start free. Upgrade any time. One plan covers both YouTube and Instagram.
          </p>
        </div>

        <div className="grid gap-6 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => (
            <Card key={plan.name} className={`relative flex flex-col ${plan.color} ${plan.popular ? "shadow-lg shadow-blue-500/20" : ""}`}>
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-blue-500 px-4 py-1 text-sm font-medium text-white">
                  Most popular
                </div>
              )}
              <CardHeader className="pb-4">
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
                <div className="mt-4">
                  <span className="text-4xl font-bold">{plan.price}</span>
                  <span className="text-muted-foreground">{plan.period}</span>
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                <ul className="space-y-3">
                  {plan.features.map((f) => {
                    const on = f.included !== false
                    return (
                      <li key={f.text} className="flex items-start gap-3">
                        {on ? <Check className="mt-0.5 h-5 w-5 shrink-0 text-accent" /> : <X className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />}
                        <span className={`text-sm ${on ? "" : "text-muted-foreground line-through"}`}>{f.text}</span>
                      </li>
                    )
                  })}
                </ul>
              </CardContent>
              <CardFooter>
                <Button asChild className="w-full" variant={plan.popular ? "default" : "outline"}>
                  <Link href={plan.href}>{plan.cta}</Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>

        <p className="mx-auto mt-12 max-w-3xl text-center text-sm leading-relaxed text-muted-foreground">
          Daily and monthly limits apply on all plans. Prices are in Indian rupees. Upgrade any time to unlock more videos and features.
        </p>
      <SectionCTA source="pricing" title="Start free, upgrade when you grow" text="Begin with 10 free videos every month. Move to a paid plan any time." />
      </Shell>
    </section>
  )
}
