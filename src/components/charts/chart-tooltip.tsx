"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export const CHART_PALETTE = [
  "#4F46E5", // Indigo
  "#0EA5E9", // Sky
  "#10B981", // Emerald
  "#F59E0B", // Amber
  "#EC4899", // Pink
  "#8B5CF6", // Violet
  "#14B8A6", // Teal
  "#F97316", // Orange
] as const;

interface TooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
  payload?: Record<string, unknown>;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  valueFormatter?: (value: number, item: TooltipPayloadItem) => string;
  footerRenderer?: (payload: TooltipPayloadItem[]) => React.ReactNode;
}

export function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter,
  footerRenderer,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="min-w-[168px] rounded-2xl border border-black/[0.08] bg-white/95 backdrop-blur-md px-3.5 py-2.5 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16)] text-xs">
      {label && (
        <p className="mb-1.5 font-semibold text-foreground border-b border-black/[0.06] pb-1">
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const numericVal =
            typeof entry.value === "number"
              ? entry.value
              : Number(entry.value ?? 0);
          const formatted = valueFormatter
            ? valueFormatter(numericVal, entry)
            : numericVal.toLocaleString();

          return (
            <div
              key={`${entry.dataKey ?? entry.name ?? idx}`}
              className="flex items-center justify-between gap-4"
            >
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color ?? "#4F46E5" }}
                />
                <span className="truncate max-w-[120px]">{entry.name}</span>
              </span>
              <span className="font-semibold text-foreground tabular-nums">
                {formatted}
              </span>
            </div>
          );
        })}
      </div>
      {footerRenderer && (
        <div className="mt-1.5 pt-1.5 border-t border-black/[0.06]">
          {footerRenderer(payload)}
        </div>
      )}
    </div>
  );
}

export function ChartInsightPill({
  label,
  value,
  tone = "neutral",
  className,
}: {
  label: string;
  value: string;
  tone?: "neutral" | "primary" | "success" | "warning" | "danger";
  className?: string;
}) {
  const toneStyles: Record<string, string> = {
    neutral: "bg-surface-muted text-foreground",
    primary: "bg-primary/10 text-primary",
    success: "bg-emerald-50 text-emerald-700",
    warning: "bg-amber-50 text-amber-700",
    danger: "bg-rose-50 text-rose-700",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium tabular-nums",
        toneStyles[tone],
        className
      )}
    >
      <span className="opacity-75">{label}:</span>
      <span className="font-semibold">{value}</span>
    </span>
  );
}
