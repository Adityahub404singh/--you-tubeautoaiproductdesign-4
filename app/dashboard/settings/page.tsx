"use client"

import React from "react"
import { Activity, Settings, ShieldCheck } from "lucide-react"

import { useDashboard } from "@/lib/dashboard/dashboard-context"
import YouTubeConnect from "@/components/YouTubeConnect"

export default function SettingsPage() {
  const {
    guards,
    updateGuards,
    activityLogs,
    channels,
    selectedChannel,
    selectChannel,
  } = useDashboard()

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <Settings className="h-3.5 w-3.5" />
          Workspace Configuration
        </span>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
          Pipeline Safeguards &amp; Settings
        </h1>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border bg-card p-5">
          <div className="flex items-center gap-2 font-bold">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <h2>Automation &amp; Credit Safeguards</h2>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border bg-background p-3.5">
              <div>
                <p className="font-semibold">Block duplicate SHA-256</p>
                <p className="text-muted-foreground">
                  Prevent queuing identical scripts/clips twice
                </p>
              </div>
              <input
                type="checkbox"
                checked={guards.blockDuplicateSha256}
                onChange={(e) =>
                  updateGuards({ ...guards, blockDuplicateSha256: e.target.checked })
                }
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border bg-background p-3.5">
              <div>
                <p className="font-semibold">Audio-first scene duration lock</p>
                <p className="text-muted-foreground">
                  Auto-fit scene length to spoken voiceover pace
                </p>
              </div>
              <input
                type="checkbox"
                checked={guards.audioFirstSceneLock}
                onChange={(e) =>
                  updateGuards({ ...guards, audioFirstSceneLock: e.target.checked })
                }
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border bg-background p-3.5">
              <div>
                <p className="font-semibold">Auto-retry failed uploads</p>
                <p className="text-muted-foreground">
                  Retry transient YouTube or Instagram upload timeouts
                </p>
              </div>
              <input
                type="checkbox"
                checked={guards.autoRetryFailedUploads}
                onChange={(e) =>
                  updateGuards({ ...guards, autoRetryFailedUploads: e.target.checked })
                }
              />
            </label>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <label className="text-muted-foreground">Target Loudness (LUFS)</label>
                <input
                  type="number"
                  value={guards.targetLufs}
                  onChange={(e) =>
                    updateGuards({ ...guards, targetLufs: Number(e.target.value) || -14 })
                  }
                  className="w-full rounded-lg border bg-background px-3 py-2 text-xs font-medium outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-muted-foreground">Max Daily Shorts</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={guards.maxDailyShorts}
                  onChange={(e) =>
                    updateGuards({
                      ...guards,
                      maxDailyShorts: Math.max(1, Number(e.target.value) || 4),
                    })
                  }
                  className="w-full rounded-lg border bg-background px-3 py-2 text-xs font-medium outline-none"
                />
              </div>
            </div>
          </div>
        </section>

        <div className="space-y-6">
          <section className="space-y-3 rounded-2xl border bg-card p-5">
            <h2 className="text-base font-bold">Channel Connections</h2>
            {channels.length > 0 && (
              <select
                value={selectedChannel}
                onChange={(e) => selectChannel(e.target.value)}
                className="w-full rounded-lg border bg-background px-3 py-2 text-xs font-medium outline-none"
              >
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name || ch.title || ch.id}
                  </option>
                ))}
              </select>
            )}
            <YouTubeConnect />
          </section>

          <section className="space-y-3 rounded-2xl border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Recent Activity Log</h2>
              <Activity className="h-4 w-4 text-primary" />
            </div>

            {activityLogs.length === 0 ? (
              <p className="text-xs text-muted-foreground">No recent activity events yet.</p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {activityLogs.map((entry) => (
                  <div key={entry.id} className="rounded-xl border bg-background/70 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{entry.action}</span>
                      <span className="text-[10px] text-muted-foreground">{entry.timestamp}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{entry.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
