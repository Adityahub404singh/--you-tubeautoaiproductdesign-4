"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { IndianRupee } from "lucide-react"

export function RevenueChart({ revenueInr = 0 }: { revenueInr?: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <IndianRupee className="h-4 w-4" />
          Revenue Overview (INR)
        </CardTitle>
        <CardDescription>Verified Razorpay payments from PostgreSQL</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex h-[220px] flex-col items-center justify-center rounded-lg border border-dashed text-center">
          <p className="text-3xl font-bold">₹{revenueInr.toLocaleString("en-IN")}</p>
          <p className="mt-2 max-w-xs text-xs text-muted-foreground">
            {revenueInr === 0
              ? "No verified Razorpay transactions recorded yet. Mock chart data has been removed."
              : "Live verified revenue total."}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

