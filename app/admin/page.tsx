"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { AdminHeader } from "@/components/admin/admin-header"
import { RevenueChart } from "@/components/admin/revenue-chart"
import { UserGrowthChart } from "@/components/admin/user-growth-chart"
import { SystemHealth } from "@/components/admin/system-health"
import { AdminRoute } from "@/components/auth/admin-route"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import {
  type AdminOverviewResponse,
  PLAN_TIERS,
  downloadJson,
  downloadUsersCsv,
  formatInr,
  formatLabel,
} from "@/lib/admin/telemetry"
import {
  Users,
  Clock,
  IndianRupee,
  CheckCircle,
  ShieldAlert,
  Youtube,
  Instagram,
  RefreshCw,
  Mail,
  Download,
  FileJson,
  Search,
} from "lucide-react"

export default function AdminPage() {
  const [data, setData] = useState<AdminOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [userSearch, setUserSearch] = useState("")
  const [planFilter, setPlanFilter] = useState<string>("all")
  const [videoSearch, setVideoSearch] = useState("")
  const [videoStatusFilter, setVideoStatusFilter] = useState<string>("all")
  const [channelFilter, setChannelFilter] = useState<string>("all")

  async function loadOverview() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" })
      const json = (await res.json()) as AdminOverviewResponse
      if (!res.ok || !json.ok) {
        setError(json.error || `Failed to load overview (${res.status})`)
      } else {
        setData(json)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading overview")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadOverview()
  }, [])

  const s = data?.summary
  const videoCounts = data?.videoCountByUser || {}

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    return (data?.users || []).filter((u) => {
      const matchesPlan = planFilter === "all" || (u.plan || "free").toLowerCase() === planFilter
      const matchesQuery =
        !q ||
        u.email.toLowerCase().includes(q) ||
        (u.name || "").toLowerCase().includes(q) ||
        (u.role || "").toLowerCase().includes(q)
      return matchesPlan && matchesQuery
    })
  }, [data?.users, planFilter, userSearch])

  const filteredVideos = useMemo(() => {
    const q = videoSearch.trim().toLowerCase()
    return (data?.videos || []).filter((v) => {
      const matchesStatus = videoStatusFilter === "all" || v.status === videoStatusFilter
      const matchesQuery = !q || v.title.toLowerCase().includes(q) || v.id.toLowerCase().includes(q)
      return matchesStatus && matchesQuery
    })
  }, [data?.videos, videoSearch, videoStatusFilter])

  const filteredChannels = useMemo(() => {
    return (data?.socialAccounts || []).filter((a) => {
      if (channelFilter === "all") return true
      if (channelFilter === "connected") return a.isConnected
      if (channelFilter === "disconnected") return !a.isConnected
      return a.provider === channelFilter
    })
  }, [data?.socialAccounts, channelFilter])

  const videoStatuses = useMemo(
    () => Array.from(new Set((data?.videos || []).map((v) => v.status))),
    [data?.videos]
  )

  return (
    <AdminRoute>
      <div className="min-h-screen bg-background">
        <AdminHeader />
        <main className="mx-auto max-w-7xl px-4 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Admin Control Center</h1>
              <p className="text-muted-foreground mt-1">
                Live PostgreSQL control for users, approvals, channels, INR billing, and safety incidents
                {data?.generatedAt ? ` · Synced ${new Date(data.generatedAt).toLocaleTimeString()}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={loadOverview} disabled={loading}>
                <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  downloadUsersCsv(
                    "youtubeauto-users.csv",
                    filteredUsers,
                    videoCounts
                  )
                }
                disabled={!filteredUsers.length}
              >
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
              <Button
                variant="outline"
                onClick={() => data && downloadJson("youtubeauto-admin-snapshot.json", data)}
                disabled={!data}
              >
                <FileJson className="h-4 w-4 mr-2" />
                Snapshot JSON
              </Button>
              <Button variant="outline" asChild>
                <Link href="/admin/email-test">
                  <Mail className="h-4 w-4 mr-2" />
                  Email Test
                </Link>
              </Button>
              <Button asChild>
                <Link href="/admin/approvals">
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Approvals ({s?.pendingApprovals ?? 0})
                </Link>
              </Button>
            </div>
          </div>

          {error && (
            <Card className="border-destructive/50 bg-destructive/5">
              <CardContent className="py-4 text-sm text-destructive flex items-center justify-between gap-4">
                <span>Failed to load admin telemetry: {error}</span>
                <Button size="sm" variant="outline" onClick={loadOverview}>
                  Retry
                </Button>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{s?.totalUsers ?? "\u2014"}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Avg {s?.avgVideosPerUser ?? 0} videos/user
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Revenue (INR)</CardTitle>
                <IndianRupee className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatInr(s?.revenueInr ?? 0)}</div>
                <p className="text-xs text-muted-foreground mt-1">Verified Razorpay payments</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{s?.pendingApprovals ?? "\u2014"}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Published: {s?.publishedVideos ?? 0} · Failed: {s?.failedVideos ?? 0}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Open Incidents</CardTitle>
                <ShieldAlert className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{s?.openIncidents ?? "\u2014"}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  YT: {s?.connectedYouTube ?? 0} · IG: {s?.connectedInstagram ?? 0} · Paused: {s?.pausedPlatforms ?? 0}
                </p>
              </CardContent>
            </Card>
          </div>

          <Tabs defaultValue="overview" className="space-y-4">
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="users">Users ({filteredUsers.length})</TabsTrigger>
              <TabsTrigger value="videos">Videos ({filteredVideos.length})</TabsTrigger>
              <TabsTrigger value="channels">Channels ({filteredChannels.length})</TabsTrigger>
              <TabsTrigger value="incidents">Incidents ({data?.incidents?.length ?? 0})</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-2">
                <RevenueChart revenueInr={s?.revenueInr ?? 0} />
                <UserGrowthChart planCounts={data?.planCounts} totalUsers={s?.totalUsers ?? 0} />
              </div>
              <SystemHealth />
            </TabsContent>

            <TabsContent value="users">
              <Card>
                <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Registered Users & Output</CardTitle>
                    <CardDescription>Live PostgreSQL accounts with per-user video counts</CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-2.5" />
                      <Input
                        placeholder="Search email, name, role..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        className="pl-8 w-56"
                      />
                    </div>
                    <select
                      value={planFilter}
                      onChange={(e) => setPlanFilter(e.target.value)}
                      className="h-9 rounded-md border bg-background px-3 text-sm"
                    >
                      <option value="all">All plans</option>
                      {PLAN_TIERS.map((tier) => (
                        <option key={tier} value={tier}>
                          {tier}
                        </option>
                      ))}
                    </select>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {filteredUsers.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No matching users found.</p>
                  ) : (
                    filteredUsers.map((u) => (
                      <div key={u.id} className="flex items-center justify-between p-3 rounded-lg border gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{u.name || "Creator"}</p>
                          <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-muted-foreground hidden sm:inline">
                            {videoCounts[u.id] || 0} videos
                          </span>
                          <Badge variant="outline" className="capitalize">
                            {u.plan || "free"}
                          </Badge>
                          <Badge variant={u.role === "admin" ? "default" : "secondary"} className="capitalize">
                            {u.role || "user"}
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="videos">
              <Card>
                <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Videos & Moderation Queue</CardTitle>
                    <CardDescription>Filter by title, ID, or workflow status</CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      placeholder="Search title or ID..."
                      value={videoSearch}
                      onChange={(e) => setVideoSearch(e.target.value)}
                      className="w-56"
                    />
                    <select
                      value={videoStatusFilter}
                      onChange={(e) => setVideoStatusFilter(e.target.value)}
                      className="h-9 rounded-md border bg-background px-3 text-sm"
                    >
                      <option value="all">All statuses</option>
                      {videoStatuses.map((st) => (
                        <option key={st} value={st}>
                          {formatLabel(st)}
                        </option>
                      ))}
                    </select>
                    <Button size="sm" asChild>
                      <Link href="/admin/approvals">Review Queue</Link>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {filteredVideos.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No matching videos.</p>
                  ) : (
                    filteredVideos.map((v) => (
                      <div key={v.id} className="flex items-center justify-between p-3 rounded-lg border gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{v.title}</p>
                          <p className="text-xs text-muted-foreground">ID: {v.id}</p>
                        </div>
                        <Badge variant="outline" className="capitalize shrink-0">
                          {formatLabel(v.status)}
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="channels">
              <Card>
                <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Connected Social Accounts</CardTitle>
                    <CardDescription>YouTube and Instagram OAuth links across all accounts</CardDescription>
                  </div>
                  <select
                    value={channelFilter}
                    onChange={(e) => setChannelFilter(e.target.value)}
                    className="h-9 rounded-md border bg-background px-3 text-sm w-44"
                  >
                    <option value="all">All channels</option>
                    <option value="youtube">YouTube only</option>
                    <option value="instagram">Instagram only</option>
                    <option value="connected">Connected</option>
                    <option value="disconnected">Disconnected</option>
                  </select>
                </CardHeader>
                <CardContent className="space-y-2">
                  {filteredChannels.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No channels match this filter.</p>
                  ) : (
                    filteredChannels.map((a) => (
                      <div key={a.id} className="flex items-center justify-between p-3 rounded-lg border">
                        <div className="flex items-center gap-3 min-w-0">
                          {a.provider === "youtube" ? (
                            <Youtube className="h-4 w-4 text-red-500 shrink-0" />
                          ) : (
                            <Instagram className="h-4 w-4 text-pink-500 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{a.accountName || a.provider}</p>
                            <p className="text-xs text-muted-foreground truncate">{a.user?.email || "\u2014"}</p>
                          </div>
                        </div>
                        <Badge variant={a.isConnected ? "default" : "destructive"}>
                          {a.isConnected ? "Connected" : "Disconnected"}
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="incidents">
              <Card>
                <CardHeader>
                  <CardTitle>Safety & Copyright Incidents</CardTitle>
                  <CardDescription>Per-platform autopilot pause log</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {(data?.incidents || []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No incidents logged. All platforms healthy.</p>
                  ) : (
                    (data?.incidents || []).map((i) => (
                      <div key={i.id} className="p-3 rounded-lg border space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium capitalize">
                            {i.platform} · {formatLabel(i.type)}
                          </p>
                          <div className="flex items-center gap-2">
                            {i.autopilotPaused && <Badge variant="secondary">Autopilot Paused</Badge>}
                            <Badge variant={i.severity === "critical" ? "destructive" : "outline"}>
                              {i.status}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground">{i.details}</p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </main>
      </div>
    </AdminRoute>
  )
}
