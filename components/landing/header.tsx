"use client"

import { useState } from "react"
import Link from "next/link"
import { Play, Menu, X, ArrowRight } from "lucide-react"
import { CONTACT } from "@/lib/constants"
import { Shell } from "./shell"

const navLinks = [
  { href: "#earn", label: "Earn" },
  { href: "#platform", label: "Platform" },
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
]

export function Header() {
  const [open, setOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 w-full">
      <div className="la-announce">
        Free to start: 2 videos every month (credit-gated). Connect YouTube and Instagram in 2 minutes.{" "}
        <Link href="/signup?source=announce">Sign up free</Link>
      </div>

      <div className="border-b border-border bg-background/95 backdrop-blur">
        <Shell className="flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2" onClick={() => setOpen(false)}>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg text-white" style={{ background: "linear-gradient(135deg,#ff1f1f,#ff3d6e)" }}>
              <Play className="h-4 w-4 fill-current" />
            </span>
            <span className="text-lg font-bold">{CONTACT.businessName}</span>
          </Link>

          <nav className="la-nav" aria-label="Main">
            {navLinks.map((l) => (
              <Link key={l.href} href={l.href} className="la-navlink text-sm text-muted-foreground transition-colors hover:text-foreground">
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <span className="la-from-sm">
              <Link href="/login" className="la-btn la-btn-outline la-btn-sm">
                Log in
              </Link>
            </span>
            <Link href="/signup?source=header" className="la-btn la-btn-primary la-btn-sm">
              Sign up free
              <ArrowRight className="la-nudge h-4 w-4" />
            </Link>
            <span className="la-below-md">
              <button
                type="button"
                className="la-btn la-btn-outline la-btn-sm"
                aria-label={open ? "Close menu" : "Open menu"}
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
              >
                {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </span>
          </div>
        </Shell>

        {open && (
          <div className="la-mobile-panel border-t border-border bg-background">
            <Shell>
              <nav className="flex flex-col py-2" aria-label="Mobile">
                {navLinks.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className="border-b border-border/50 py-3 text-base text-muted-foreground hover:text-foreground"
                  >
                    {l.label}
                  </Link>
                ))}
                <div className="la-actions py-4">
                  <Link href="/signup?source=menu" className="la-btn la-btn-primary" onClick={() => setOpen(false)}>
                    Sign up free
                  </Link>
                  <Link href="/login" className="la-btn la-btn-outline" onClick={() => setOpen(false)}>
                    Log in
                  </Link>
                </div>
              </nav>
            </Shell>
          </div>
        )}
      </div>
    </header>
  )
}

