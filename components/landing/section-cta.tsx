import Link from "next/link"
import { ArrowRight, ArrowDown } from "lucide-react"

/** Sign up / log in strip at the end of every section, with an arrow that points to the button. */
export function SectionCTA({ title, text, source }: { title: string; text: string; source: string }) {
  return (
    <div className="la-sectioncta la-card-hot">
      <div>
        <p className="text-xl font-bold md:text-2xl" style={{ fontFamily: "var(--la-display)" }}>
          {title}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground md:text-base">{text}</p>
      </div>
      <div className="la-cta-col">
        <span className="la-pointer" aria-hidden>
          <span className="la-pointer-label">Go to sign up</span>
          <ArrowDown className="la-pointer-arrow" />
        </span>
        <div className="la-actions">
          <Link href={`/signup?source=${source}`} className="la-btn la-btn-primary">
            Sign up free
            <ArrowRight className="la-nudge h-4 w-4" />
          </Link>
          <Link href="/login" className="la-btn la-btn-outline">
            Log in
          </Link>
        </div>
      </div>
    </div>
  )
}
