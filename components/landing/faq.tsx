import { Shell } from "./shell"
import { SectionCTA } from "./section-cta"

const faqs = [
  { q: "Will I make money with this?", a: "We cannot promise income, and nobody honestly can. What we do is make the daily posting automatic, so you can build an audience. Earning depends on your niche, content quality and audience, and on YouTube and Instagram rules, such as the YouTube Partner Program requirements. Many creators earn through ads, brand deals, affiliate links or by selling their own products or services." },
  { q: "How fast can I start?", a: "Sign up, connect your accounts and pick your niche or add a sample video. Most people finish setup in a few minutes and approve their 30-day plan the same day." },
  { q: "Can I use this for both YouTube and Instagram?", a: "Yes. Connect one or both. The same video is made in 16:9 for YouTube and 9:16 for Instagram Reels, with a separate title and caption for each." },
  { q: "Can I use my own video?", a: "Yes. Preview it on this page, then continue in your workspace. AI can follow its style, or cut long videos and raw clips into Shorts and Reels. Adding your own video is available on Starter, Pro and Creator plans." },
  { q: "Which video formats work?", a: "MP4, MOV and WebM. If a file does not load, export it as MP4 from your phone gallery or editing app and try again." },
  { q: "Is my video uploaded when I preview it here?", a: "No. The preview on this page runs on your device only. Nothing is uploaded until you add the file inside your signed-in workspace." },
  { q: "Which Instagram account do I need?", a: "An Instagram Business or Creator account linked to a Facebook Page. Instagram only allows automatic posting for these account types, and switching is free in Instagram settings." },
  { q: "Do I have to review videos before they go live?", a: "You decide. Review the 30-day plan and each video first, or turn on full automation and let it post on its own." },
  { q: "Is my channel safe?", a: "We connect through the official YouTube and Instagram sign-in. We never ask for your password, and you can disconnect at any time from your dashboard or your Google and Instagram settings." },
  { q: "What languages are supported?", a: "50+ languages for scripts, voiceovers and subtitles, including Hindi and English." },
  { q: "What happens when I reach my monthly video limit?", a: "Posting pauses until the next month, or you can upgrade at any time to continue right away. Videos already scheduled are not deleted." },
  { q: "How do I pay, and can I cancel?", a: "Plans are billed monthly in Indian rupees. There is no lock-in. Cancel from your dashboard and keep access until the end of the billing month." },
]

export function FAQ() {
  return (
    <section id="faq" className="scroll-mt-20 border-y border-border bg-secondary/20 py-20 md:py-28">
      <Shell>
        <h2 className="mx-auto mb-12 max-w-2xl text-balance text-center text-3xl font-bold md:text-4xl lg:text-5xl">Questions, answered</h2>
        <div className="mx-auto max-w-3xl divide-y divide-border rounded-2xl border border-border bg-card">
          {faqs.map((f) => (
            <details key={f.q} className="group p-5 md:p-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {f.q}
                <span className="text-xl text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      <SectionCTA source="faq" title="Still thinking? Try it free" text="Create an account, connect your channel and see it for yourself." />
      </Shell>
    </section>
  )
}
