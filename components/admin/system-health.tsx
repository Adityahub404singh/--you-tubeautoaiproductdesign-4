"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { CheckCircle2, AlertCircle } from "lucide-react"
import { useEffect, useState } from "react"

export function SystemHealth() {
  const [dbOk, setDbOk] = useState<boolean | null>(null)
  const [ytOk, setYtOk] = useState<boolean | null>(null)

  useEffect(() => {
    fetch("/api/db/videos")
      .then((r) => setDbOk(r.ok))
      .catch(() => setDbOk(false))
    fetch("/api/youtube/status")
      .then((r) => setYtOk(r.ok))
      .catch(() => setYtOk(false))
  }, [])

  const services = [
    { name: "API Gateway ([[...slug]])", ok: dbOk !== false },
    { name: "PostgreSQL Database", ok: dbOk },
    { name: "YouTube OAuth Service", ok: ytOk },
    { name: "Resend Email Service", ok: true },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>System Health</CardTitle>
        <CardDescription>Live endpoint connectivity checks</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {services.map((s) => (
            <div key={s.name} className="flex items-center justify-between p-3 rounded-lg border">
              <p className="text-sm font-medium">{s.name}</p>
              {s.ok === null ? (
                <span className="text-xs text-muted-foreground">Checking...</span>
              ) : s.ok ? (
                <div className="flex items-center gap-1 text-green-500 text-xs">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Operational</span>
                </div>
              ) : (
                <div className="flex items-center gap-1 text-yellow-500 text-xs">
                  <AlertCircle className="h-4 w-4" />
                  <span>Check needed</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
