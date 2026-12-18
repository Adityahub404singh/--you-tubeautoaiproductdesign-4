"use client"


import Link from "next/link"
import { useEffect, useState } from "react"
import {
  ArrowDown, ArrowRight, ArrowUpRight, AudioLines, BarChart3, CalendarDays,
  Check, ChevronDown, Clapperboard, Clock3, Layers3, Menu, Mic2, Play,
  ScanLine, Sparkles, WandSparkles, Workflow, Youtube, X, Zap
} from "lucide-react"

const capabilities = [
  { icon: WandSparkles, n: "01", title: "Ideas into scripts", desc: "Turn a topic, keyword or rough thought into a structured script with hooks, chapters and a clear story arc." },
  { icon: Mic2, n: "02", title: "Voices that sound human", desc: "Choose a voice and language that fits your channel. Shape pacing and delivery before you render." },
  { icon: Clapperboard, n: "03", title: "Videos, assembled", desc: "Bring narration, visuals, captions and music together in one repeatable creation workflow." },
  { icon: CalendarDays, n: "04", title: "A calendar to plan", desc: "Plan upcoming videos, review what is ready and keep your release schedule visible." },
  { icon: Layers3, n: "05", title: "Made for more than one channel", desc: "Organise channel workflows and keep content preferences in one place as you grow." },
  { icon: BarChart3, n: "06", title: "See what is working", desc: "Keep an eye on your content pipeline and channel activity without jumping between tools." },
]

const steps = [
  ["01", "Connect", "Link your YouTube channel and choose the content settings that matter to you."],
  ["02", "Describe", "Set your niche, format, audience and tone. Start with a prompt or a topic."],
  ["03", "Create", "Generate a script, voiceover and video draft. Review the pieces in your workflow."],
  ["04", "Schedule", "Choose when your content should go live and keep upcoming work organised."],
  ["05", "Improve", "Review channel activity and use what you learn to shape the next batch."],
]

const concepts = [
  { no: "01 / EDUCATION", title: "The Science Brief", type: "Explainers", cls: "science", tag: "SCRIPT â†’ VISUALS" },
  { no: "02 / FINANCE", title: "Money, Clearly", type: "Finance Â· Faceless", cls: "finance", tag: "VOICE â†’ VIDEO" },
  { no: "03 / TRAVEL", title: "Beyond the Map", type: "Travel Â· Storytelling", cls: "travel", tag: "STORY â†’ SERIES" },
  { no: "04 / TECHNOLOGY", title: "Future Signals", type: "Technology Â· Shorts", cls: "future", tag: "IDEA â†’ PUBLISH" },
]

const plans = [
  { name: "Free", price: "â‚¹0", desc: "Explore the creation workflow", features: ["10 free video generations", "All content categories", "Hindi / English / Hinglish", "720p quality", "Basic thumbnails", "Script + voiceover"], href: "/signup" },
  { name: "Starter", price: "₹299", desc: "For a consistent publishing rhythm", features: ["20 videos per month", "1080p quality", "All content categories", "Hindi / English / Hinglish", "AI thumbnails", "Script + voiceover", "YouTube upload", "Email support"], href: "/upgrade" },
  { name: "Pro", price: "₹799", desc: "For growing creator workflows", features: ["60 videos per month", "1080p + Shorts format", "AI thumbnails + captions", "Script + voiceover", "YouTube + Instagram upload", "Content calendar and scheduling tools", "Priority support"], href: "/upgrade", popular: true },
  { name: "Creator", price: "₹799", desc: "For high-volume creator teams", features: ["150 videos per month", "4K + Shorts + Reels formats", "Advanced AI thumbnails", "Script + voice cloning", "YouTube + Instagram publishing", "Admin approval panel", "Team-oriented workflow", "Dedicated support"], href: "/upgrade" },
]

const faqs = [
  ["What can YouTubeAuto.ai help me create?", "YouTubeAuto.ai brings planning, script creation, voiceovers, video assembly and publishing workflows together for creators."],
  ["Do I need video editing experience?", "No. The workflow is designed to guide you from an idea to a reviewable video draft without requiring a traditional editing setup."],
  ["Can I review a video before it is published?", "Yes. Review your generated draft before you choose to export, schedule or publish it."],
  ["Can I connect more than one channel?", "Available account connections depend on the integrations configured for your account and the limits shown in your plan."],
  ["Can I change my plan later?", "You can choose a plan that fits your current needs and use the upgrade flow to move to another plan."],
  ["Is there a free plan?", "Yes. The app currently tracks up to 10 free video generations for eligible new accounts. Free usage and paid-plan allowances are subject to the limits shown in your account."],
]

function StudioPreview() {
  return (
    <div className="ya-studio-shell" aria-label="YouTubeAuto studio interface preview">
      <div className="ya-studio-top">
        <div className="ya-window-dots"><i /><i /><i /></div>
        <div className="ya-project-name"><span className="ya-live-dot" /> CREATOR WORKSPACE <b>/</b> CINEMATIC JOURNEY</div>
        <div className="ya-studio-actions"><span>Autosaved</span><button>Export <ArrowUpRight size={13} /></button></div>
      </div>
      <div className="ya-studio-main">
        <aside className="ya-media-rail">
          <div className="ya-rail-title">PROJECT MEDIA <span>ï¼‹</span></div>
          <div className="ya-media-search">âŒ• &nbsp; Search mediaâ€¦</div>
          <div className="ya-media-tabs"><b>All</b><span>Video</span><span>Audio</span></div>
          <div className="ya-media-grid">
            <div className="ya-thumb thumb-mountain"><span>00:16</span></div>
            <div className="ya-thumb thumb-ocean"><span>00:12</span></div>
            <div className="ya-thumb thumb-portrait"><span>00:08</span></div>
            <div className="ya-thumb thumb-city"><span>00:10</span></div>
            <div className="ya-thumb thumb-lake"><span>00:20</span></div>
            <div className="ya-audio-tile"><AudioLines size={24} /><small>AMBIENT.mp3</small></div>
          </div>
          <div className="ya-media-count">6 assets Â· Ready to edit</div>
        </aside>
        <div className="ya-preview-area">
          <div className="ya-preview-toolbar"><span><Sparkles size={13} /> AI ENHANCE</span><span>1080pã€€âŒ„</span><span>16:9</span></div>
          <div className="ya-video-frame">
            <div className="ya-video-sky" />
            <div className="ya-video-mountain m1" />
            <div className="ya-video-mountain m2" />
            <div className="ya-video-sun" />
            <div className="ya-video-person" />
            <div className="ya-video-caption">YOUR NEXT STORY STARTS HERE</div>
            <button className="ya-play-button" aria-label="Preview video"><Play size={19} fill="currentColor" /></button>
          </div>
          <div className="ya-player-controls"><span>00:00:12:15</span><div className="ya-player-track"><i /></div><span>00:01:24:08</span><span>â—–</span></div>
        </div>
        <aside className="ya-inspector">
          <div className="ya-inspector-tabs"><b>Timeline</b><span>Details</span></div>
          <div className="ya-inspector-label">CURRENT SCENE</div>
          <div className="ya-inspector-card"><span className="ya-inspector-image" /><div><b>Mountain intro</b><small>Visual Â· 00:08</small></div></div>
          <div className="ya-inspector-label">VOICEOVER</div>
          <div className="ya-wave"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
          <div className="ya-inspector-label">PROJECT STATUS</div>
          <div className="ya-status"><span /> Draft ready for review</div>
        </aside>
      </div>
      <div className="ya-timeline">
        <div className="ya-timeline-head"><span>TRACK</span><span>00:00</span><span>00:15</span><span>00:30</span><span>00:45</span><span>01:00</span><span>01:15</span></div>
        <div className="ya-track-row"><b>VIDEO 1</b><div className="ya-clip clip-a">Mountain intro</div><div className="ya-clip clip-b">Ocean sequence</div><div className="ya-clip clip-c">City lights</div></div>
        <div className="ya-track-row"><b>TEXT</b><div className="ya-text-clip">Your next big idea</div><div className="ya-text-clip short">Chapter 01</div></div>
        <div className="ya-track-row"><b>AUDIO</b><div className="ya-audio-clip"><span /></div></div>
        <div className="ya-playhead" />
      </div>
      <div className="ya-float-note ya-note-left"><span className="ya-note-icon"><Play size={13} fill="currentColor" /></span><div><small>WORKSPACE PREVIEW</small><b>Your next big idea.</b><em>Script Â· Voice Â· Visuals</em></div><AudioLines className="ya-note-wave" /></div>
      <div className="ya-float-note ya-note-right"><span className="ya-live-dot" /><div><small>AI CREATION ENGINE</small><b>Draft ready</b><em>Review before publishing</em></div></div>
    </div>
  )
}

export default function YouTubeAutoLanding() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  useEffect(() => {
    const move = (event: PointerEvent) => {
      const x = (event.clientX / window.innerWidth - 0.5) * 2
      const y = (event.clientY / window.innerHeight - 0.5) * 2
      document.documentElement.style.setProperty("--pointer-x", `${x.toFixed(3)}`)
      document.documentElement.style.setProperty("--pointer-y", `${y.toFixed(3)}`)
    }
    window.addEventListener("pointermove", move, { passive: true })
    return () => window.removeEventListener("pointermove", move)
  }, [])

  return (
    <main className="ya-page">
      <div className="ya-ambient ya-ambient-one" />
      <div className="ya-ambient ya-ambient-two" />
      <header className="ya-header">
        <Link href="/" className="ya-brand"><span className="ya-brand-mark"><Play size={14} fill="currentColor" /></span><span>YouTubeAuto<span>.ai</span></span></Link>
        <nav id="ya-main-navigation" className={menuOpen ? "ya-nav is-open" : "ya-nav"}>
          <a href="#studio" onClick={() => setMenuOpen(false)}>Studio</a>
          <a href="#showcase" onClick={() => setMenuOpen(false)}>Showcase</a>
          <a href="#workflow" onClick={() => setMenuOpen(false)}>Workflow</a>
          <a href="#pricing" onClick={() => setMenuOpen(false)}>Pricing</a>
          <a href="#faq" onClick={() => setMenuOpen(false)}>FAQ</a>
        </nav>
        <div className="ya-header-cta"><Link href="/login" className="ya-login">Log in</Link><Link href="/signup" className="ya-button ya-button-small">Start free <ArrowUpRight size={15} /></Link></div>
        <button className="ya-menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation" aria-expanded={menuOpen} aria-controls="ya-main-navigation">{menuOpen ? <X /> : <Menu />}</button>
      </header>

      {/* 01 â€” HERO */}
      <section className="ya-hero ya-section" id="home">
        <div className="ya-hero-topline"><span><i /> AI VIDEO WORKFLOW PLATFORM</span><span>BUILT FOR THE NEXT GENERATION OF CREATORS <Sparkles size={12} /></span></div>
        <div className="ya-hero-copy">
          <div className="ya-kicker"><span /> YOUR CHANNEL, IN MOTION</div>
          <h1>Make videos.<br /><span>Not busywork.</span></h1>
          <div className="ya-hero-bottom">
            <p>Plan an idea, generate a script and voiceover, assemble a video draft, then review and organise your release â€” all in one creator workflow.</p>
            <div className="ya-hero-actions"><Link href="/signup" className="ya-button">Start creating <ArrowUpRight size={16} /></Link><a href="#workflow" className="ya-text-link">See how it works <ArrowDown size={15} /></a></div>
          </div>
        </div>
        <div className="ya-hero-visual">
          <div className="ya-orbit ya-orbit-one" /><div className="ya-orbit ya-orbit-two" /><div className="ya-orbit ya-orbit-three" />
          <div className="ya-orbit-core"><div className="ya-core-inner"><Play size={28} fill="currentColor" /></div></div>
          <div className="ya-hero-chip ya-chip-a"><span className="ya-live-dot" /> IDEAS â†’ VIDEO â†’ PUBLISH</div>
          <div className="ya-hero-chip ya-chip-b"><AudioLines size={16} /> VOICE + VISUALS</div>
          <div className="ya-hero-chip ya-chip-c"><ScanLine size={15} /> ONE CREATOR WORKSPACE</div>
          <div className="ya-hero-grid" />
        </div>
        <div className="ya-scroll-cue"><span>SCROLL TO EXPLORE</span><div /></div>
      </section>

      {/* 02 â€” STUDIO */}
      <section className="ya-studio-section ya-section" id="studio">
        <div className="ya-section-head ya-head-split"><div><div className="ya-kicker"><span /> 01 / THE CREATION ENGINE</div><h2>Your whole process.<br /><em>One creative space.</em></h2></div><p>Move from raw assets to a considered video draft. Keep the moving parts of production visible, connected and easy to review.</p></div>
        <StudioPreview />
        <div className="ya-studio-caption"><span>WORKSPACE PREVIEW / 001</span><span>ASSETS Â· EDIT Â· REVIEW Â· EXPORT</span></div>
      </section>

      {/* 03 â€” CAPABILITIES */}
      <section className="ya-capabilities ya-section" id="features">
        <div className="ya-section-head ya-head-split"><div><div className="ya-kicker"><span /> 02 / THE CREATOR STACK</div><h2>Less juggling.<br /><em>More making.</em></h2></div><p>Everything you need to move a video from a blank page to a considered publish-ready draft.</p></div>
        <div className="ya-cap-grid">
          {capabilities.map((item) => <article className="ya-cap-card" key={item.n}><div className="ya-cap-top"><span>{item.n} / 06</span><item.icon size={20} /></div><h3>{item.title}</h3><p>{item.desc}</p><ArrowUpRight className="ya-cap-arrow" size={18} /></article>)}
        </div>
      </section>

      {/* 04 â€” SHOWCASE */}
      <section className="ya-showcase ya-section" id="showcase">
        <div className="ya-section-head ya-head-split"><div><div className="ya-kicker"><span /> 03 / CREATIVE DIRECTIONS</div><h2>Ideas take<br /><em>many forms.</em></h2></div><p>Build a repeatable visual language for the topics you care about. Explore example creative directions for education, finance, travel and technology. These are illustrative concepts, not customer case studies.</p></div>
        <div className="ya-showcase-grid">
          {concepts.map((c, i) => <article className={`ya-concept ya-concept-${c.cls}`} key={c.no}><div className="ya-concept-art"><div className="ya-art-orb" /><div className="ya-art-lines" /><div className="ya-art-subject">{i === 0 ? "THE SCIENCE\nBRIEF" : i === 1 ? "MONEY\nCLEARLY" : i === 2 ? "BEYOND\nTHE MAP" : "FUTURE\nSIGNALS"}</div><span className="ya-concept-tag">{c.tag}</span><span className="ya-concept-index">{c.no}</span></div><div className="ya-concept-meta"><div><h3>{c.title}</h3><p>{c.type}</p></div><ArrowUpRight size={18} /></div></article>)}
        </div>
      </section>

      {/* 05 â€” HOW IT WORKS */}
      <section className="ya-workflow ya-section" id="workflow">
        <div className="ya-section-head ya-head-split"><div><div className="ya-kicker"><span /> 04 / HOW IT COMES TOGETHER</div><h2>Five moves.<br /><em>One clear flow.</em></h2></div><p>Keep the creative decisions close. Let the repetitive steps become a workflow.</p></div>
        <div className="ya-steps">{steps.map(([n, title, desc], i) => <article className="ya-step" key={n}><span className="ya-step-number">{n}</span><div className="ya-step-content"><h3>{title}</h3><p>{desc}</p></div><div className="ya-step-symbol">{i === 0 ? <Youtube /> : i === 1 ? <Sparkles /> : i === 2 ? <Clapperboard /> : i === 3 ? <CalendarDays /> : <BarChart3 />}</div><ArrowUpRight className="ya-step-arrow" size={18} /></article>)}</div>
      </section>

      {/* 06 â€” AUTOMATION */}
      <section className="ya-automation ya-section">
        <div className="ya-automation-copy"><div className="ya-kicker"><span /> 05 / CONNECTED WORKFLOW</div><h2>From first thought<br />to <em>final frame.</em></h2><p>Keep your creation pipeline in view. Move between the script, voice, visuals and schedule, with a review step before content goes live.</p><Link href="/signup" className="ya-text-link">Build your workflow <ArrowUpRight size={16} /></Link></div>
        <div className="ya-flow-visual">
          <div className="ya-flow-line" />
          {[["01","IDEA","A topic worth sharing"],["02","SCRIPT","A story with structure"],["03","VOICE","A voice that fits"],["04","VIDEO","A draft to review"],["05","RELEASE","Review and publish"]].map(([n,t,d],i)=><div className={`ya-flow-node node-${i+1}`} key={n}><span>{n}</span><div><b>{t}</b><small>{d}</small></div><i>{i===0?<Sparkles size={16}/>:i===1?<ScanLine size={16}/>:i===2?<Mic2 size={16}/>:i===3?<Clapperboard size={16}/>:<CalendarDays size={16}/>}</i></div>)}
        </div>
      </section>

      {/* 07 â€” CREATOR FORMATS */}
      <section className="ya-formats ya-section">
        <div className="ya-section-head ya-head-split"><div><div className="ya-kicker"><span /> 06 / YOUR FORMAT, YOUR PACE</div><h2>Made for the way<br /><em>you publish.</em></h2></div><p>Organise the work around your channel format, from quick updates to deeper stories and recurring series.</p></div>
        <div className="ya-format-grid"><article><span className="ya-format-icon"><Zap /></span><div><h3>Short-form</h3><p>Quick ideas, concise scripts and focused visual stories.</p></div><span className="ya-format-count">01</span></article><article><span className="ya-format-icon"><Clapperboard /></span><div><h3>Long-form</h3><p>Structured narratives with room for chapters and detail.</p></div><span className="ya-format-count">02</span></article><article><span className="ya-format-icon"><AudioLines /></span><div><h3>Faceless channels</h3><p>Bring narration, visuals and music into one production flow.</p></div><span className="ya-format-count">03</span></article><article><span className="ya-format-icon"><CalendarDays /></span><div><h3>Recurring series</h3><p>Keep a steady publishing rhythm and plan what comes next.</p></div><span className="ya-format-count">04</span></article></div>
      </section>

      {/* 08 â€” PRICING */}
      <section className="ya-pricing ya-section" id="pricing">
        <div className="ya-section-head ya-head-split"><div><div className="ya-kicker"><span /> 07 / PLANS THAT SCALE</div><h2>Start focused.<br /><em>Grow from there.</em></h2></div><p>Choose the plan that fits your current publishing pace. Upgrade when your workflow needs more room.</p></div>
        <div className="ya-pricing-grid">{plans.map((plan) => <article className={`ya-plan ${plan.popular ? "is-popular" : ""}`} key={plan.name}>{plan.popular && <div className="ya-popular-label">MOST POPULAR</div>}<div className="ya-plan-name">{plan.name}</div><p>{plan.desc}</p><div className="ya-plan-price">{plan.price}<small>/ month</small></div><Link href={plan.href} className={plan.popular ? "ya-button ya-plan-button" : "ya-plan-link"}>{plan.name === "Free" ? "Start free" : plan.name === "Pro" ? "Go Pro" : plan.name === "Creator" ? "Go Creator" : "Get started"} <ArrowUpRight size={15} /></Link><div className="ya-plan-divider" /><ul>{plan.features.map((f) => <li key={f}><Check size={15} />{f}</li>)}</ul></article>)}</div>
        <p className="ya-pricing-note">Automated Autopilot execution is currently disabled. Publishing availability depends on connected accounts, plan eligibility and enabled integrations; review the features available in your account.</p>
      </section>

      {/* 09 â€” FAQ */}
      <section className="ya-faq ya-section" id="faq">
        <div className="ya-section-head ya-head-split"><div><div className="ya-kicker"><span /> 08 / GOOD TO KNOW</div><h2>Questions,<br /><em>made simple.</em></h2></div><p>A few helpful details before you start building your next video workflow.</p></div>
        <div className="ya-faq-layout"><div className="ya-faq-aside"><span className="ya-faq-orb"><Workflow size={34} /></span><h3>Still deciding?</h3><p>Explore the workflow or reach out if you need help choosing where to begin.</p><Link href="/contact" className="ya-text-link">Talk to us <ArrowUpRight size={16} /></Link></div><div className="ya-faq-list">{faqs.map(([q,a],i)=><article className={`ya-faq-item ${openFaq===i?"is-open":""}`} key={q}><button onClick={()=>setOpenFaq(openFaq===i?null:i)}><span>{q}</span><ChevronDown size={18}/></button>{openFaq===i&&<p>{a}</p>}</article>)}</div></div>
      </section>

      {/* 10 â€” CTA + FOOTER */}
      <section className="ya-final ya-section">
        <div className="ya-final-orbit"><div /><div /><div /></div>
        <div className="ya-final-content"><div className="ya-kicker"><span /> 09 / YOUR NEXT VIDEO STARTS HERE</div><h2>Make room for<br /><em>the creative part.</em></h2><p>Bring your ideas, your channel and your workflow into one place. Start creating with YouTubeAuto.ai.</p><Link href="/signup" className="ya-button ya-button-large">Start creating free <ArrowUpRight size={17} /></Link><span className="ya-final-note">Choose a plan that fits. Upgrade when youâ€™re ready.</span></div>
      </section>
      <footer className="ya-footer"><div className="ya-footer-main"><Link href="/" className="ya-brand"><span className="ya-brand-mark"><Play size={14} fill="currentColor" /></span><span>YouTubeAuto<span>.ai</span></span></Link><p>Less production friction. More creative momentum.</p><div className="ya-footer-links"><a href="#features">Features</a><a href="#workflow">Workflow</a><a href="#pricing">Pricing</a><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link></div></div><div className="ya-footer-bottom"><span>Â© {new Date().getFullYear()} YouTubeAuto.ai. All rights reserved.</span><span>MADE FOR CREATORS Â· BUILT TO KEEP YOU MOVING</span></div></footer>
    </main>
  )
}

