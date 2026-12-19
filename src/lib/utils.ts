import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CURRENCY_META: Record<
  string,
  { symbol: string; decimals: number; locale: string }
> = {
  INR: { symbol: "₹", decimals: 2, locale: "en-IN" },
  USD: { symbol: "$", decimals: 2, locale: "en-US" },
  EUR: { symbol: "€", decimals: 2, locale: "de-DE" },
  GBP: { symbol: "£", decimals: 2, locale: "en-GB" },
  JPY: { symbol: "¥", decimals: 0, locale: "ja-JP" },
  AUD: { symbol: "A$", decimals: 2, locale: "en-AU" },
  SGD: { symbol: "S$", decimals: 2, locale: "en-SG" },
  THB: { symbol: "฿", decimals: 2, locale: "th-TH" },
};

export function formatMoney(minorUnits: number, currency = "INR"): string {
  const meta = CURRENCY_META[currency] ?? {
    symbol: currency + " ",
    decimals: 2,
    locale: "en-US",
  };
  const divisor = Math.pow(10, meta.decimals);
  const major = minorUnits / divisor;
  return new Intl.NumberFormat(meta.locale, {
    style: "currency",
    currency,
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  }).format(major);
}

export function toMinorUnits(majorAmount: number | string, currency = "INR"): number {
  const meta = CURRENCY_META[currency] ?? { decimals: 2 };
  const factor = Math.pow(10, meta.decimals);
  const parsed =
    typeof majorAmount === "string" ? parseFloat(majorAmount) : majorAmount;
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * factor);
}

export function toMajorUnits(minorUnits: number, currency = "INR"): number {
  const meta = CURRENCY_META[currency] ?? { decimals: 2 };
  const factor = Math.pow(10, meta.decimals);
  return minorUnits / factor;
}

export function computeTripStatus(
  startDate: Date,
  endDate: Date,
  currentStatus?: string,
  archivedAt?: Date | null
): "planning" | "upcoming" | "ongoing" | "completed" | "archived" {
  if (archivedAt || currentStatus === "archived") {
    return "archived";
  }

  const now = new Date();
  const start = new Date(startDate);
  const end = new Date(endDate);

  // Normalize to start/end of day in UTC for reliable day comparisons
  const nowDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const startDay = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const endDay = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());

  if (nowDay > endDay) {
    return "completed";
  }
  if (nowDay >= startDay && nowDay <= endDay) {
    return "ongoing";
  }
  if (currentStatus === "planning") {
    return "planning";
  }
  return "upcoming";
}
