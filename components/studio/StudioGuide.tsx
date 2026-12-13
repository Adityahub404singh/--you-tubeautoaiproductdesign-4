"use client";

import { CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  hasTopic: boolean;
  hasScript: boolean;
  hasScenes: boolean;
  rendering: boolean;
  rendered: boolean;
  scheduledCount: number;
  selectedNicheName?: string;
  busy?: boolean;
  onGenerateNextForCategory: () => void;
}

interface StepDef {
  title: string;
  subtitle: string;
  done: boolean;
}

export function StudioGuide({
  hasTopic,
  hasScript,
  hasScenes,
  rendering,
  rendered,
  scheduledCount,
  selectedNicheName,
  busy,
  onGenerateNextForCategory,
}: Props) {
  const steps: StepDef[] = [
    {
      title: "1. Pick a Category",
      subtitle: "AI auto-writes hook, script & visuals",
      done: hasScript,
    },
    {
      title: "2. Only Edit What You Want",
      subtitle: "Tweak any line, scene, or voice",
      done: hasScript && hasScenes,
    },
    {
      title: "3. Create HD Video or Schedule",
      subtitle: "1080p high-bitrate export & auto-post",
      done: rendered,
    },
  ];

  const currentIndex = steps.findIndex((s) => !s.done);
  const current = currentIndex === -1 ? steps.length : currentIndex;

  let nextAction: string;
  if (rendering) {
    nextAction = "Your 1080p HD video is building now. Watch live progress below.";
  } else if (rendered) {
    nextAction = 'Video ready! Click "Open Approvals" to publish, or click "Next Video Idea" for another one.';
  } else if (!hasTopic || !hasScript) {
    nextAction = `Click any category below (or "Next Video Idea") and AI will automatically build the hook, script, and visuals for you.`;
  } else {
    nextAction =
      'Everything is pre-filled for you! Just edit any text if you want, then click "Create Video Now" or set a schedule.';
  }

  return (
    <div className="space-y-3 border-t pt-3">
      <div className="grid gap-2 sm:grid-cols-3">
        {steps.map((step, index) => {
          const isCurrent = index === current;
          return (
            <div
              key={step.title}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 transition ${
                step.done
                  ? "border-emerald-500/40 bg-emerald-500/5"
                  : isCurrent
                  ? "border-primary bg-primary/5 ring-1 ring-primary/40"
                  : "bg-muted/20 opacity-70"
              }`}
            >
              {step.done ? (
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-500" />
              ) : (
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCurrent ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {index + 1}
                </span>
              )}
              <div className="text-xs">
                <div className="font-bold">{step.title}</div>
                <div className="text-muted-foreground">{step.subtitle}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm">
        <p>
          <span className="font-semibold">Ready for you: </span>
          {nextAction}
          {scheduledCount > 0 && !rendering && (
            <span className="text-muted-foreground">
              {" "}
              ({scheduledCount} scheduled {scheduledCount === 1 ? "post" : "posts"} queued below.)
            </span>
          )}
        </p>

        <Button
          type="button"
          size="sm"
          variant="default"
          disabled={busy}
          onClick={onGenerateNextForCategory}
        >
          <Sparkles className="mr-1.5 h-3.5 w-3.5" />
          Next {selectedNicheName ? `${selectedNicheName} ` : ""}Video Idea
        </Button>
      </div>
    </div>
  );
}