"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { AdminHeader } from "@/components/admin/admin-header"
import { AdminRoute } from "@/components/auth/admin-route"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { CheckCircle2, XCircle, Mail, Send, ArrowLeft, ShieldCheck, Loader2 } from "lucide-react"

export default function AdminEmailTestPage() {
  const [email, setEmail] = useState("singhaditya4560@gmail.com")
  const [sending, setSending] = useState(false)
  const [testingTemplates, setTestingTemplates] = useState(false)
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)

  useEffect(() => {
    fetch("/api/admin/overview", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setConfigured(Boolean(d?.emailConfigured)))
      .catch(() => setConfigured(false))
  }, [])

  async function sendTest(template?: string) {
    if (!email.trim()) return
    template ? setTestingTemplates(true) : setSending(true)
    setResult(null)
    try {
      const res = await fetch("/api/email/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: email.trim(), template }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        setResult({ ok: true, message: data.message || `Email delivered to ${email}` })
      } else {
        setResult({ ok: false, message: data.error || data.message || `Failed (${res.status})` })
      }
    } catch (err) {
      setResult({ ok: false, message: err instanceof Error ? err.message : "Network error" })
    } finally {
      setSending(false)
      setTestingTemplates(false)
    }
  }

  return (
    <AdminRoute>
      <div className="min-h-screen bg-background">
        <AdminHeader />
        <main className="mx-auto max-w-4xl px-4 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" asChild className="-ml-2">
                  <Link href="/admin">
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    Back to Admin
                  </Link>
                </Button>
              </div>
              <h1 className="text-2xl font-bold tracking-tight mt-1">Email Notification Diagnostics</h1>
              <p className="text-sm text-muted-foreground">
                Verify live Resend delivery for approvals, rejections, uploads, and alerts.
              </p>
            </div>
            <Badge variant={configured ? "default" : "destructive"} className="px-3 py-1">
              {configured === null ? "Checking..." : configured ? "Resend Live" : "Key Missing"}
            </Badge>
          </div>

          {/* Live Status Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Provider</CardDescription>
                <CardTitle className="text-lg flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-500" />
                  Resend API
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {configured ? "RESEND_API_KEY detected in environment." : "Add RESEND_API_KEY to enable live email."}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Transport Route</CardDescription>
                <CardTitle className="text-lg flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  /api/email/test
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Ready for single & template verification.
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Automated Triggers</CardDescription>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Mail className="h-4 w-4 text-blue-500" />
                  7 Active Events
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Approved, Rejected, Published, Failed, Copyright, Credits, Payment.
              </CardContent>
            </Card>
          </div>

          {/* Interactive Test Sender */}
          <Card>
            <CardHeader>
              <CardTitle>Send Verification Email</CardTitle>
              <CardDescription>
                Deliver a real HTML notification directly to your inbox using the active Resend transport.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter recipient email"
                  className="flex-1"
                />
                <Button onClick={() => sendTest()} disabled={sending || !email.trim()}>
                  {sending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                  Send Test Email
                </Button>
                <Button variant="outline" onClick={() => sendTest("approval")} disabled={testingTemplates || !email.trim()}>
                  {testingTemplates ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                  Test Approval Template
                </Button>
              </div>

              {result && (
                <div
                  className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
                    result.ok
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-destructive/30 bg-destructive/10 text-destructive"
                  }`}
                >
                  {result.ok ? <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" /> : <XCircle className="h-4 w-4 mt-0.5 shrink-0" />}
                  <span>{result.message}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Notification Trigger Reference Table */}
          <Card>
            <CardHeader>
              <CardTitle>Automated Notification Map</CardTitle>
              <CardDescription>Every email sent by YouTubeAuto.ai in production</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y text-sm">
                {[
                  ["Admin Approval", "Video approved & scheduled for publish"],
                  ["Admin Rejection", "Exact affected section + reviewer feedback"],
                  ["Publish Success", "Live YouTube / Instagram link after upload"],
                  ["Publish Failure", "API error reason + reconnect warning"],
                  ["Copyright Alert", "Per-platform safety pause notice"],
                  ["Low Credits", "Remaining balance + upgrade link"],
                  ["Payment Receipt", "Razorpay verified INR receipt"],
                ].map(([title, desc]) => (
                  <div key={title} className="flex items-center justify-between py-2.5 gap-4">
                    <span className="font-medium">{title}</span>
                    <span className="text-muted-foreground text-xs text-right">{desc}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </AdminRoute>
  )
}
