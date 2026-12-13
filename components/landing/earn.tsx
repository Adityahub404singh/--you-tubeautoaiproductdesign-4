import { Youtube, Megaphone, Link2, ShoppingBag, Repeat } from "lucide-react"
import { Shell } from "./shell"
import { SectionCTA } from "./section-cta"

const paths = [
  {
    icon: Youtube,
    title: "YouTube ad revenue",
    text: "When your channel meets YouTube Partner Program rules, you can earn from ads on long videos and Shorts. Posting every day builds the audience those rules ask for.",
  },
  {
    icon: Megaphone,
    title: "Brand deals and collabs",
    text: "A growing YouTube channel and Instagram page get noticed by brands. Regular posts give them proof that your page is active.",
  },
  {
    icon: Link2,
    title: "Affiliate links",
    text: "Add product links to your descriptions and captions. When people buy through your link, you can earn a commission.",
  },
  {
    icon: ShoppingBag,
    title: "Your own product or service",
    text: "Send viewers to your shop, course, service or WhatsApp. Every video becomes a free way to bring people to you.",
  },
]

export function Earn() {
  return (
    <section id="earn" className="scroll-mt-20 border-y border-border bg-secondary/20 py-20 md:py-28">
      <Shell>
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="la-badge-hot mb-4">
            <Repeat className="h-4 w-4" />
            Consistency is the engine
          </p>
          <h2 className="mb-4 text-balance text-3xl font-bold md:text-4xl lg:text-5xl">
            Post daily. Build an audience. <span className="la-grad">Open more ways to earn.</span>
          </h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Most creators stop because making a video every day is hard. We do that part for you, so your channel and
            your page keep growing while you focus on your business.
          </p>
        </div>

        <div className="la-grid-4">
          {paths.map((p) => (
            <div key={p.title} className="la-card-hot la-hover rounded-2xl p-5">
              <span className="la-icon-hot mb-4">
                <p.icon className="h-5 w-5" />
              </span>
              <h3 className="mb-2 text-lg font-semibold">{p.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{p.text}</p>
            </div>
          ))}
        </div>

        <p className="mx-auto mt-6 max-w-3xl text-center text-xs leading-relaxed text-muted-foreground">
          Income is not guaranteed. Results depend on your niche, content quality, audience and the rules of YouTube and
          Instagram.
        </p>

        <SectionCTA
          source="earn"
          title="Start building your audience today"
          text="Sign up free, connect your accounts and let the daily posting begin."
        />
      </Shell>
    </section>
  )
}
