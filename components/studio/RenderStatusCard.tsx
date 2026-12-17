"use client";

import { CheckCircle2, Clock, ExternalLink, LoaderCircle, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { describeRenderStatus, humanizeKey, type Tone } from "@/lib/studio-schedule-utils";

export interface RenderJobView {
  id: string;
  projectId: string;
  status: string;
  progress?: number;
  stage?: string;
  outputUrl?: string | null;
  videoUrl?: string | null;
  errorMessage?: string | null;
  errorCode?: string | null;
}

interface Props {
  job: RenderJobView;
  connectionNote?: string;
  onRetry: () => void;
  onOpenApprovals: () => void;
  onDismiss: () => void;
}

const CARD_TONE: Record<Tone, string> = {
  neutral: "border-border bg-muted/20",
  info: "border-primary/40 bg-primary/5",
  success: "border-emerald-500/40 bg-emerald-500/5",
  warning: "border-amber-500/40 bg-amber-500/5",
  danger: "border-red-500/40 bg-red-500/5",
};

const STEPS = ["Request received", "Waiting in line", "Building video", "Ready to review"];

export function RenderStatusCard({ job, connectionNote, onRetry, onOpenApprovals, onDismiss }: Props) {
  const view = describeRenderStatus(job.status);
  const completed = job.status === "completed" || job.status === "complete";
  const percent = Math.max(0, Math.min(100, Math.round(job.progress ?? (completed ? 100 : 0))));
  const waitingToStart = job.status === "queued" && percent === 0;
  const mediaUrl = job.outputUrl || job.videoUrl || null;

  const currentStep = completed ? STEPS.length : job.status === "queued" ? 1 : 2;

  return (
    <Card className={CARD_TONE[view.tone]}>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 pb-3">
        <div className="flex items-start gap-3">
          {view.spinning && !completed ? (
            <LoaderCircle className="mt-0.5 h-5 w-5 animate-spin text-primary" />
          ) : completed ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-500" />
          ) : view.tone === "warning" ? (
            <Clock className="mt-0.5 h-5 w-5 text-amber-500" />
          ) : (
            <XCircle className="mt-0.5 h-5 w-5 text-destructive" />
          )}
          <div>
            <CardTitle className="text-base">{completed ? "Render Complete" : view.label}</CardTitle>
            <p className="text-xs text-muted-foreground">
              {waitingToStart
                ? "Your HD video is in line and will start shortly."
                : view.spinning && !completed
                ? `${percent}% complete. Current step: ${humanizeKey(job.stage) || "Working"}.`
                : completed
                ? mediaUrl
                  ? "Watch it below, then open Approvals to publish it."
                  : "Video render finished on disk (check storage/videos), but no playback URL was attached to this job."
                : "Nothing is lost. Your project and script are saved."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {view.needsRetry && (
            <Button type="button" size="sm" variant="outline" onClick={onRetry}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          )}
          {completed && (
            <Button type="button" size="sm" variant="secondary" onClick={onOpenApprovals}>
              Open Approvals
              <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          )}
          {(view.terminal || completed) && (
            <Button type="button" size="sm" variant="ghost" onClick={onDismiss}>
              Close
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pt-0">
        {connectionNote && !view.terminal && !completed && (
          <p role="alert" className="text-sm text-amber-600 dark:text-amber-400">
            {connectionNote}
          </p>
        )}

        {(view.spinning || completed) && (
          <ol className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            {STEPS.map((step, index) => (
              <li
                key={step}
                aria-current={index === currentStep ? "step" : undefined}
                className={`flex items-center gap-1.5 ${
                  index === currentStep ? "font-semibold text-foreground" : "text-muted-foreground"
                }`}
              >
                {index < currentStep ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Clock className="h-3.5 w-3.5" />
                )}
                {step}
              </li>
            ))}
          </ol>
        )}

        {(view.spinning || completed) && (
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={completed ? 100 : percent}
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${waitingToStart ? 4 : completed ? 100 : percent}%` }}
            />
          </div>
        )}

        {view.needsRetry && (
          <div className="rounded-xl border bg-background p-3 text-sm">
            <div className="font-semibold">What happened</div>
            <p className="mt-1 text-muted-foreground">
              {job.errorMessage || "Something went wrong while building this video."}
            </p>
            {job.errorCode && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                Error code: <code className="rounded bg-muted px-1 py-0.5">{job.errorCode}</code>
              </p>
            )}
          </div>
        )}

        {mediaUrl && (
          <video controls src={mediaUrl} className="max-h-96 w-full rounded-xl border bg-black" />
        )}
      </CardContent>
    </Card>
  );
}