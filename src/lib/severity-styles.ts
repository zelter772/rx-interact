import type { InteractionSeverity } from "@/lib/interactions";

export const SEVERITY_STYLES: Record<
  InteractionSeverity,
  { label: string; bg: string; text: string; border: string }
> = {
  major: {
    label: "Major",
    bg: "bg-severity-major/10",
    text: "text-severity-major",
    border: "border-severity-major",
  },
  moderate: {
    label: "Moderate",
    bg: "bg-severity-moderate/10",
    text: "text-severity-moderate",
    border: "border-severity-moderate",
  },
  minor: {
    label: "Minor",
    bg: "bg-severity-minor/10",
    text: "text-severity-minor",
    border: "border-severity-minor",
  },
  unknown: {
    label: "Unknown severity",
    bg: "bg-ink/5",
    text: "text-ink/60",
    border: "border-ink/20",
  },
};
