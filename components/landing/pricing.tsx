import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Check } from "lucide-react"
import Link from "next/link"
import { Shell } from "./shell"
import { SUBSCRIPTION_PLANS, type PlanTier } from "@/lib/monetization/plans"

const DISPLAY_TIERS: { key: PlanTier; description: string; cta: string; href: string; popular?: boolean; color: string }[] = [
  { key: "FREE", description: "Try it with no risk", cta: "Sign up free", href: "/signup", color: "border-border" },
  { key: "STARTER", description: "For small creators", cta: "Get started", href: "/upgrade", color: "border-emerald-500/50" },
  { key: "CREATOR", description: "Full AutoPilot + AI thumbnails", cta: "Go Creator", href: "/upgrade", popular: true, color: "border-blue-500" },
  { key: "PRO", description: "For growing channels & A/B", cta: "Go Pro", href: "/upgrade", color: "border-purple-500/60" },
  { key: "BUSINESS", description: "Teams & multi-brand agencies", cta: "Start Business", href: "/upgrade", color: "border-amber-500/60" },
]

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-20 py-20 md:py-28">
      <Shell>
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <h2 className="mb-4 text-balance text-3xl font-bold md:text-4xl lg:text-5xl">
            Simple, transparent pricing
          </h2>
          <p className="text-muted-foreground">
            Synced directly with backend plan limits. AI video generation uses separate credit add-ons.
            Monetized channels follow a 15% revenue-share agreement.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-5">
          {DISPLAY_TIERS.map(({ key, description, cta, href, popular, color }) => {
            const plan = SUBSCRIPTION_PLANS[key]
            return (
              <Card key={plan.id} className={`flex flex-col border-2 ${color} ${popular ? "shadow-lg" : ""}`}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>{plan.name}</CardTitle>
                    {popular && (
                      <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-medium text-white">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <CardDescription>{description}</CardDescription>
                  <div className="pt-2 text-3xl font-bold">
                    ₹{plan.monthlyPriceInr.toLocaleString("en-IN")}
                    <span className="text-sm font-normal text-muted-foreground">/month</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {plan.accountsLimit} account(s) • {plan.scriptsPerMonth} scripts/mo • {plan.includedVideoCredits} AI video credits
                  </p>
                </CardHeader>

                <CardContent className="flex-1 space-y-2 text-sm">
                  {plan.features.map((feat) => (
                    <div key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </CardContent>

                <CardFooter>
                  <Button asChild className="w-full" variant={popular ? "default" : "outline"}>
                    <Link href={href}>{cta}</Link>
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      </Shell>
    </section>
  )
}
