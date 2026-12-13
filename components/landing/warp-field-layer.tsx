"use client";

import { WarpFieldBackground } from "@/src/shaders/warp-field/WarpFieldBackground";

type WarpFieldLayerProps = {
  variant: "letters" | "streaks";
  className?: string;
};

/** Brand-tuned presentation wrapper; the registered ThreeUI renderer stays untouched. */
export function WarpFieldLayer({ variant, className = "" }: WarpFieldLayerProps) {
  return (
    <div className={`yta-warp-layer ${className}`} aria-hidden="true">
      <WarpFieldBackground
        variant={variant}
        speed={15.0}
        streakOpacity={variant === "letters" ? 0.60 : 0.42}
        tileOpacity={variant === "letters" ? 0.90 : 0.58}
        fov={75}
        hue={42}
        saturation={0.88}
        brightness={variant === "letters" ? 0.72 : 0.58}
      />
    </div>
  );
}
