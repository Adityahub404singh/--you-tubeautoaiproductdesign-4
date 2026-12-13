import Link from "next/link"
import { ArrowRight } from "lucide-react"

/** Mobile-only bar that keeps Sign up and Log in on screen while scrolling. */
export function StickyCTA() {
  return (
    <div className="la-sticky">
      <Link href="/signup?source=sticky" className="la-btn la-btn-primary">
        Sign up free
        <ArrowRight className="la-nudge h-4 w-4" />
      </Link>
      <Link href="/login" className="la-btn la-btn-outline">
        Log in
      </Link>
    </div>
  )
}
