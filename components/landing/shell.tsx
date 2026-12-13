import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

/** Centered page width. Use this instead of Tailwind's `container` (not centered in Tailwind v4). */
export function Shell({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)} {...props} />
}
