"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function UserGrowthChart({
  planCounts = {},
  totalUsers = 0,
}: {
  planCounts?: Record<string, number>
  totalUsers?: number
}) {
  const tiers = ["free", "starter", "creator", "pro", "business"]
  const max = Math.max(totalUsers, 1)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Users by Plan</CardTitle>
        <CardDescription>Live tier distribution from PostgreSQL ({totalUsers} total)</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4 py-2">
          {tiers.map((tier) => {
            const count = planCounts[tier] || 0
            const pct = Math.round((count / max) * 100)
            return (
              <div key={tier} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="capitalize font-medium">{tier}</span>
                  <span className="text-muted-foreground">
                    {count} users ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
