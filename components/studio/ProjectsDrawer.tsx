"use client";

import React, { useMemo, useState } from "react";
import {
  FolderOpen,
  Search,
  Trash2,
  X,
  CalendarClock,
  CheckCircle2,
  FileEdit,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectRecord } from "./studio-types";

interface ProjectsDrawerProps {
  open: boolean;
  onClose: () => void;
  projects: ProjectRecord[];
  activeProjectId: string | null;
  onLoadProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onBulkDeleteFailed: () => void;
}

export function ProjectsDrawer({
  open,
  onClose,
  projects,
  activeProjectId,
  onLoadProject,
  onDeleteProject,
  onBulkDeleteFailed,
}: ProjectsDrawerProps) {
  const [tab, setTab] = useState<"all" | "completed" | "scheduled" | "draft" | "failed">("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    return {
      all: projects.length,
      completed: projects.filter((p) => p.status === "completed" || p.status === "ready").length,
      scheduled: projects.filter((p) => p.status === "scheduled").length,
      draft: projects.filter((p) => p.status === "draft" || p.status === "queued").length,
      failed: projects.filter((p) => p.status === "failed").length,
    };
  }, [projects]);

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (tab === "completed" && p.status !== "completed" && p.status !== "ready") return false;
      if (tab === "scheduled" && p.status !== "scheduled") return false;
      if (tab === "draft" && p.status !== "draft" && p.status !== "queued") return false;
      if (tab === "failed" && p.status !== "failed") return false;
      if (query.trim()) {
        return p.topic.toLowerCase().includes(query.trim().toLowerCase());
      }
      return true;
    });
  }, [projects, tab, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-xl flex-col border-l bg-background shadow-2xl">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h2 className="text-lg font-bold">My Saved Videos & Drafts</h2>
            <p className="text-xs text-muted-foreground">
              Click Edit on any video to load its script, scenes, or reschedule.
            </p>
          </div>
          <Button type="button" size="icon" variant="ghost" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="space-y-3 border-b bg-muted/20 px-5 py-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search your videos..."
                className="w-full rounded-xl border bg-background py-2 pl-9 pr-3 text-sm"
              />
            </div>
            {counts.failed > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onBulkDeleteFailed}
                className="shrink-0 text-destructive hover:text-destructive"
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Clean Failed ({counts.failed})
              </Button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: `All (${counts.all})` },
                { id: "completed", label: `Ready (${counts.completed})` },
                { id: "scheduled", label: `Scheduled (${counts.scheduled})` },
                { id: "draft", label: `Drafts (${counts.draft})` },
                { id: "failed", label: `Failed (${counts.failed})` },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  tab === item.id
                    ? "bg-primary text-primary-foreground"
                    : "border bg-background text-muted-foreground hover:border-primary/40"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              No projects match this filter.
            </div>
          ) : (
            filtered.map((proj) => {
              const isCurrent = proj.id === activeProjectId;
              return (
                <div
                  key={proj.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                    isCurrent ? "border-primary bg-primary/5" : "bg-card hover:border-primary/40"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      {proj.status === "scheduled" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-300">
                          <CalendarClock className="h-3 w-3" />
                          Scheduled
                        </span>
                      ) : proj.status === "completed" || proj.status === "ready" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Ready
                        </span>
                      ) : proj.status === "failed" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                          <AlertCircle className="h-3 w-3" />
                          Failed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                          <FileEdit className="h-3 w-3" />
                          {proj.status}
                        </span>
                      )}

                      {proj.subcategoryId && (
                        <span className="truncate font-mono text-[10px] text-muted-foreground">
                          {proj.subcategoryId}
                        </span>
                      )}
                    </div>
                    <div className="truncate text-sm font-semibold">{proj.topic}</div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        onLoadProject(proj.id);
                        onClose();
                      }}
                    >
                      <FolderOpen className="mr-1.5 h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => onDeleteProject(proj.id)}
                      title="Delete project"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}