"use client"

import React from "react"
import { ProtectedRoute } from "@/components/auth/protected-route"
import { DashboardProvider } from "@/lib/dashboard/dashboard-context"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <DashboardProvider>
        <DashboardShell>{children}</DashboardShell>
      </DashboardProvider>
    </ProtectedRoute>
  )
}
