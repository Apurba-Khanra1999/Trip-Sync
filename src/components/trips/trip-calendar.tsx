"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface CalendarDayItem {
  id: string;
  dayId: string;
  title: string;
  startTime: string | null;
  location: string | null;
}

interface CalendarItineraryDay {
  id: string;
  dayNumber: number;
  date: string;
  title: string;
}

interface TripCalendarProps {
  tripId: string;
  startDate: string;
  endDate: string;
  days?: CalendarItineraryDay[];
  items?: CalendarDayItem[];
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function TripCalendar({
  tripId,
  startDate,
  endDate,
  days = [],
  items = [],
}: TripCalendarProps) {
  const tripStart = useMemo(() => new Date(startDate), [startDate]);
  const tripEnd = useMemo(() => new Date(endDate), [endDate]);

  const startKey = useMemo(() => toDayKey(tripStart), [tripStart]);
  const endKey = useMemo(() => toDayKey(tripEnd), [tripEnd]);
  const todayKey = toMemoTodayKey();

  const [viewMonth, setViewMonth] = useState(
    () => new Date(tripStart.getFullYear(), tripStart.getMonth(), 1)
  );
  const [selectedKey, setSelectedKey] = useState<string>(startKey);

  const dayMap = useMemo(() => {
    const map = new Map<string, CalendarItineraryDay>();
    for (const d of days) {
      map.set(toDayKey(new Date(d.date)), d);
    }
    return map;
  }, [days]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ date: Date; key: string } | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const dt = new Date(year, month, day);
      cells.push({ date: dt, key: toDayKey(dt) });
    }
    return cells;
  }, [viewMonth]);

  const selectedDay = dayMap.get(selectedKey);
  const selectedItems = useMemo(() => {
    if (!selectedDay) return [];
    return items.filter((i) => i.dayId === selectedDay.id);
  }, [selectedDay, items]);

  const monthLabel = viewMonth.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  const tripDurationDays = Math.max(
    1,
    Math.round((tripEnd.getTime() - tripStart.getTime()) / 86_400_000) + 1
  );

  return (
    <Card>
      <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            Trip Calendar
          </CardTitle>
          <CardDescription>
            {tripDurationDays} {tripDurationDays === 1 ? "day" : "days"} ·{" "}
            {tripStart.toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })}{" "}
            –{" "}
            {tripEnd.toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </CardDescription>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setViewMonth(
                new Date(tripStart.getFullYear(), tripStart.getMonth(), 1)
              );
              setSelectedKey(startKey);
            }}
          >
            Trip Dates
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() =>
              setViewMonth(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
              )
            }
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-xs sm:text-sm font-semibold min-w-[120px] text-center">
            {monthLabel}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() =>
              setViewMonth(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
              )
            }
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* 7-Column Calendar Grid */}
        <div className="lg:col-span-3 space-y-2">
          <div className="grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pb-1">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} className="h-10" />;

              const isStart = cell.key === startKey;
              const isEnd = cell.key === endKey;
              const isInTrip = cell.key >= startKey && cell.key <= endKey;
              const isSelected = cell.key === selectedKey;
              const isToday = cell.key === todayKey;
              const itinDay = dayMap.get(cell.key);
              const dayItemCount = itinDay
                ? items.filter((i) => i.dayId === itinDay.id).length
                : 0;

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedKey(cell.key)}
                  className={`relative h-10 sm:h-11 flex flex-col items-center justify-center text-xs transition-all cursor-pointer ${
                    isStart && isEnd
                      ? "rounded-full bg-primary text-white font-bold shadow-sm"
                      : isStart
                        ? "rounded-l-full bg-primary text-white font-bold shadow-sm"
                        : isEnd
                          ? "rounded-r-full bg-primary text-white font-bold shadow-sm"
                          : isInTrip
                            ? "bg-primary/12 text-primary font-semibold"
                            : "rounded-xl text-foreground hover:bg-surface-muted"
                  } ${
                    isSelected && !isStart && !isEnd
                      ? "ring-2 ring-primary ring-inset"
                      : ""
                  } ${
                    isToday && !isStart && !isEnd
                      ? "underline decoration-primary underline-offset-2"
                      : ""
                  }`}
                >
                  <span className="tabular-nums">{cell.date.getDate()}</span>
                  {dayItemCount > 0 && (
                    <span
                      className={`mt-0.5 h-1 w-1 rounded-full ${
                        isStart || isEnd ? "bg-white" : "bg-primary"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-primary" />
              Trip Start / End
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary/20" />
              Trip Dates
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Has Activities
            </span>
          </div>
        </div>

        {/* Selected Date Schedule Preview */}
        <div className="lg:col-span-2 rounded-2xl border border-black/[0.06] bg-surface-muted/50 p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {selectedDay
                    ? `Day ${String(selectedDay.dayNumber).padStart(2, "0")}`
                    : "Selected Date"}
                </p>
                <h4 className="text-sm font-semibold mt-0.5">
                  {selectedDay
                    ? selectedDay.title
                    : new Date(selectedKey + "T00:00:00").toLocaleDateString(
                        undefined,
                        {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        }
                      )}
                </h4>
              </div>
            </div>

            {selectedItems.length > 0 ? (
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {selectedItems.map((act) => (
                  <div
                    key={act.id}
                    className="rounded-xl bg-surface border border-black/[0.05] p-2.5 text-xs space-y-1 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold truncate">
                        {act.title}
                      </span>
                      {act.startTime && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-primary shrink-0 tabular-nums">
                          <Clock className="h-2.5 w-2.5" />
                          {act.startTime}
                        </span>
                      )}
                    </div>
                    {act.location && (
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1 truncate">
                        <MapPin className="h-2.5 w-2.5 shrink-0" />
                        {act.location}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground py-4">
                {selectedDay
                  ? "No activities scheduled for this day yet."
                  : "Outside trip dates. Click a highlighted trip date to preview its schedule."}
              </p>
            )}
          </div>

          <Link href={`/dashboard/trips/${tripId}/itinerary`}>
            <Button variant="outline" size="sm" className="w-full">
              Open Full Itinerary →
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

function toMemoTodayKey(): string {
  return toDayKey(new Date());
}
