import Link from "next/link"
import { Play, Mail, Youtube, Instagram } from "lucide-react"
import { CONTACT } from "@/lib/constants"
import { Shell } from "./shell"

const link = "text-sm text-muted-foreground transition-colors hover:text-foreground"

export function Footer() {
  return (
    <footer className="border-t border-border">
      <Shell className="la-footer-pad py-12">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link href="/" className="mb-4 flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                <Play className="h-4 w-4 fill-current" />
              </span>
              <span className="text-lg font-bold">{CONTACT.businessName}</span>
            </Link>
            <p className="mb-5 max-w-md text-sm leading-relaxed text-muted-foreground">
              A creator workflow for turning ideas and your own footage into polished content for YouTube and Instagram.
              Create, review and publish with control.
            </p>
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-lg border border-border text-muted-foreground" aria-label="YouTube">
                <Youtube className="h-4 w-4" />
              </span>
              <span className="grid h-9 w-9 place-items-center rounded-lg border border-border text-muted-foreground" aria-label="Instagram">
                <Instagram className="h-4 w-4" />
              </span>
            </div>
            <a href={`mailto:${CONTACT.email}`} className={`inline-flex items-center gap-2 ${link}`}>
              <Mail className="h-4 w-4" />
              {CONTACT.email}
            </a>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-semibold">Explore</h3>
            <ul className="space-y-3">
              <li><Link href="#platform" className={link}>Platform</Link></li>
              <li><Link href="#features" className={link}>Features</Link></li>
              <li><Link href="#your-video" className={link}>Use your own video</Link></li>
              <li><Link href="#how-it-works" className={link}>How it works</Link></li>
              <li><Link href="#pricing" className={link}>Pricing</Link></li>
              <li><Link href="#faq" className={link}>FAQ</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-semibold">Company</h3>
            <ul className="space-y-3">
              <li><Link href="/contact" className={link}>Contact</Link></li>
              <li><Link href="/privacy" className={link}>Privacy</Link></li>
              <li><Link href="/login" className={link}>Log in</Link></li>
              <li><Link href="/signup" className={link}>Get started</Link></li>
              <li>
                <a href={CONTACT.whatsappLink} target="_blank" rel="noopener noreferrer" className={link}>WhatsApp support</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} {CONTACT.businessName}. All rights reserved.</p>
          <p>YouTube and Instagram are trademarks of their owners. We are not affiliated with them.</p>
        </div>
      </Shell>
    </footer>
  )
}
