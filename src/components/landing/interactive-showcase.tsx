"use client";

import { useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  MapPin,
  MessageSquare,
  Phone,
  Pin,
  Receipt,
  ShieldAlert,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

type TabId = "itinerary" | "expenses" | "polls" | "chat" | "tasks";

const TABS: Array<{ id: TabId; label: string; icon: typeof CalendarDays }> = [
  { id: "itinerary", label: "Itinerary", icon: CalendarDays },
  { id: "expenses", label: "Bill Split", icon: Receipt },
  { id: "polls", label: "Group Polls", icon: BarChart3 },
  { id: "chat", label: "Chat & Pins", icon: MessageSquare },
  { id: "tasks", label: "Tasks & Vault", icon: ClipboardList },
];

const INITIAL_ACTIVITIES = [
  {
    id: "a1",
    time: "08:00 AM",
    title: "Arrive at NJP Station & mountain transfer",
    location: "Siliguri → Darjeeling",
    done: true,
  },
  {
    id: "a2",
    time: "11:30 AM",
    title: "Check in at Windamere Heritage Stay",
    location: "Observatory Hill",
    done: true,
  },
  {
    id: "a3",
    time: "04:00 PM",
    title: "Sunset walk & coffee on Mall Road",
    location: "Chowrasta Square",
    done: false,
  },
];

const SPLIT_MODES = {
  equal: {
    label: "Equal Split",
    note: "₹12,000 divided equally across 4 travelers",
    rows: [
      { name: "Apurba", detail: "25%", amount: "₹3,000" },
      { name: "Rahul", detail: "25%", amount: "₹3,000" },
      { name: "Ananya", detail: "25%", amount: "₹3,000" },
      { name: "Kabir", detail: "25%", amount: "₹3,000" },
    ],
  },
  percentage: {
    label: "Percentage",
    note: "Custom % allocation summing to exactly 100%",
    rows: [
      { name: "Apurba", detail: "35%", amount: "₹4,200" },
      { name: "Rahul", detail: "25%", amount: "₹3,000" },
      { name: "Ananya", detail: "20%", amount: "₹2,400" },
      { name: "Kabir", detail: "20%", amount: "₹2,400" },
    ],
  },
  shares: {
    label: "By Shares",
    note: "Couple room takes 2 shares, solo rooms take 1",
    rows: [
      { name: "Apurba", detail: "2 shares", amount: "₹4,800" },
      { name: "Rahul", detail: "1 share", amount: "₹2,400" },
      { name: "Ananya", detail: "1 share", amount: "₹2,400" },
      { name: "Kabir", detail: "1 share", amount: "₹2,400" },
    ],
  },
} as const;

export function InteractiveShowcase() {
  const [activeTab, setActiveTab] = useState<TabId>("itinerary");
  const [activities, setActivities] = useState(INITIAL_ACTIVITIES);
  const [splitMode, setSplitMode] = useState<keyof typeof SPLIT_MODES>("equal");
  const [pollVote, setPollVote] = useState<number>(0);
  const [tasksDone, setTasksDone] = useState<Record<string, boolean>>({
    t1: true,
    t2: false,
    t3: false,
  });

  const baseVotes = [5, 2, 1];
  const votes = baseVotes.map((v, i) => (i === pollVote ? v + 1 : v));
  const totalVotes = votes.reduce((s, v) => s + v, 0);

  return (
    <div className="rounded-[2rem] border border-black/[0.08] bg-white shadow-[0_24px_64px_-24px_rgba(15,23,42,0.14)] overflow-hidden">
      {/* Top interactive tab strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-black/[0.06] bg-slate-50/80 px-3 py-3 sm:px-5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer",
                active
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white hover:text-slate-900"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Preview body */}
      <div className="p-5 sm:p-8 min-h-[340px] flex flex-col justify-between">
        {activeTab === "itinerary" && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <div className="lg:col-span-2 space-y-2.5">
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700">
                Day 01 · Darjeeling Hills
              </span>
              <h3 className="text-xl font-bold tracking-tight text-slate-900">
                A timeline everyone actually reads.
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Click any stop to mark it complete. Every activity keeps its
                time, location pin, booking confirmation, and estimated cost in
                sync with the trip calendar.
              </p>
            </div>
            <div className="lg:col-span-3 space-y-0">
              {activities.map((a, idx) => (
                <div key={a.id} className="relative flex gap-4 pb-5 last:pb-0">
                  {idx < activities.length - 1 && (
                    <span
                      className="absolute left-[9px] top-6 bottom-0 border-l-2 border-dotted border-slate-300"
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setActivities((prev) =>
                        prev.map((item) =>
                          item.id === a.id
                            ? { ...item, done: !item.done }
                            : item
                        )
                      )
                    }
                    aria-label={`Toggle ${a.title}`}
                    className="relative z-10 mt-1 h-5 w-5 rounded-full border-2 border-slate-900 bg-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <span
                      className={cn(
                        "h-2.5 w-2.5 rounded-full transition-colors",
                        a.done ? "bg-indigo-600" : "bg-slate-900"
                      )}
                    />
                  </button>
                  <div
                    onClick={() =>
                      setActivities((prev) =>
                        prev.map((item) =>
                          item.id === a.id
                            ? { ...item, done: !item.done }
                            : item
                        )
                      )
                    }
                    className={cn(
                      "flex-1 rounded-2xl border p-3.5 transition-all cursor-pointer",
                      a.done
                        ? "border-emerald-200/70 bg-emerald-50/40"
                        : "border-black/[0.06] bg-white hover:border-indigo-200 hover:shadow-sm"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-indigo-600 tabular-nums">
                        {a.time}
                      </span>
                      {a.done ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Done
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Tap to complete
                        </span>
                      )}
                    </div>
                    <p
                      className={cn(
                        "text-sm font-semibold mt-0.5",
                        a.done
                          ? "line-through text-slate-500"
                          : "text-slate-900"
                      )}
                    >
                      {a.title}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3 w-3" /> {a.location}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "expenses" && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <div className="lg:col-span-2 space-y-3">
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                Minor-Unit Accounting
              </span>
              <h3 className="text-xl font-bold tracking-tight text-slate-900">
                Split bills to the last paisa.
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Switch split modes below to see exact allocations. No floating
                point drift, no mystery rounding — only the expense creator and
                trip owner can edit records.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(Object.keys(SPLIT_MODES) as Array<keyof typeof SPLIT_MODES>).map(
                  (m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSplitMode(m)}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                        splitMode === m
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      )}
                    >
                      {SPLIT_MODES[m].label}
                    </button>
                  )
                )}
              </div>
            </div>
            <div className="lg:col-span-3 rounded-2xl border border-black/[0.06] bg-slate-50/60 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-black/[0.06] pb-3">
                <div>
                  <p className="text-xs text-slate-500">Hotel & Breakfast (2 nights)</p>
                  <p className="text-lg font-bold text-slate-900 tabular-nums">
                    ₹12,000.00
                  </p>
                </div>
                <span className="rounded-full bg-white border border-black/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  Paid by Apurba
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {SPLIT_MODES[splitMode].note}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SPLIT_MODES[splitMode].rows.map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between rounded-xl bg-white border border-black/[0.05] px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {row.name}
                      </p>
                      <p className="text-[11px] text-slate-500">{row.detail}</p>
                    </div>
                    <span className="text-sm font-bold text-indigo-700 tabular-nums">
                      {row.amount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "polls" && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <div className="lg:col-span-2 space-y-2.5">
              <span className="inline-flex items-center rounded-full bg-fuchsia-50 px-3 py-1 text-[11px] font-semibold text-fuchsia-700">
                Democratic Planning
              </span>
              <h3 className="text-xl font-bold tracking-tight text-slate-900">
                Settle debates before you pack.
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Trip owners launch polls for hotels, restaurants, dates, or
                transport. Click an option to cast your vote and see live result
                bars update instantly.
              </p>
            </div>
            <div className="lg:col-span-3 rounded-2xl border border-black/[0.06] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-900">
                  Where should we stay in Darjeeling?
                </p>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {totalVotes} votes
                </span>
              </div>
              {[
                { label: "Windamere Heritage Hotel", meta: "Central · Mountain view" },
                { label: "Mayfair Tea Resort", meta: "Quiet · Pool & spa" },
                { label: "Cedar Inn Boutique", meta: "Cozy · Budget-friendly" },
              ].map((opt, i) => {
                const pct = Math.round((votes[i] / totalVotes) * 100);
                const selected = pollVote === i;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setPollVote(i)}
                    className={cn(
                      "relative w-full overflow-hidden rounded-xl border p-3 text-left transition-all cursor-pointer",
                      selected
                        ? "border-indigo-500 bg-indigo-50/40"
                        : "border-black/[0.06] hover:border-slate-300"
                    )}
                  >
                    <div
                      className={cn(
                        "absolute inset-y-0 left-0 transition-all duration-300",
                        selected ? "bg-indigo-100/70" : "bg-slate-100/70"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                    <div className="relative flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={cn(
                            "h-4.5 w-4.5 rounded-full flex items-center justify-center shrink-0",
                            selected
                              ? "bg-indigo-600 text-white"
                              : "border border-slate-300 bg-white"
                          )}
                        >
                          {selected && <Check className="h-3 w-3" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {opt.label}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {opt.meta}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-900 tabular-nums shrink-0">
                        {pct}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "chat" && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <div className="lg:col-span-2 space-y-2.5">
              <span className="inline-flex items-center rounded-full bg-sky-50 px-3 py-1 text-[11px] font-semibold text-sky-700">
                Real-Time Messaging
              </span>
              <h3 className="text-xl font-bold tracking-tight text-slate-900">
                Critical updates never get buried.
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Keep trip conversations separate from noisy family chats. Trip
                owners can pin departure times, gate changes, and meeting spots
                right at the top.
              </p>
            </div>
            <div className="lg:col-span-3 rounded-2xl border border-black/[0.06] bg-slate-50/60 p-4 space-y-3">
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
                <Pin className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                    Pinned by Trip Owner
                  </p>
                  <p className="text-xs text-amber-950 font-medium">
                    Meet at Platform 3 by 7:15 AM sharp. Cab driver contact is
                    saved in the Emergency Vault.
                  </p>
                </div>
              </div>
              <div className="space-y-2.5">
                <div className="flex justify-start">
                  <div className="max-w-[82%] rounded-2xl rounded-tl-sm bg-white border border-black/[0.06] px-3.5 py-2 text-xs text-slate-800 shadow-xs">
                    <span className="block font-semibold text-indigo-600 mb-0.5">
                      Ananya
                    </span>
                    Uploaded the hotel voucher to Documents!
                  </div>
                </div>
                <div className="flex justify-end">
                  <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-slate-900 px-3.5 py-2 text-xs text-white shadow-xs">
                    Perfect — just logged the cab deposit in Expenses too.
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "tasks" && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <div className="lg:col-span-2 space-y-2.5">
              <span className="inline-flex items-center rounded-full bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-700">
                Ready & Safe
              </span>
              <h3 className="text-xl font-bold tracking-tight text-slate-900">
                Assign gear & guard emergency info.
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Assign items to one member, several friends, or the entire group
                — each member sees only their own tasks. Store emergency
                numbers, hospitals, and insurance in one tap-to-call vault.
              </p>
            </div>
            <div className="lg:col-span-3 space-y-3">
              <div className="rounded-2xl border border-black/[0.06] bg-white p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>Packing Responsibilities</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> Assigned privately
                  </span>
                </div>
                {[
                  { id: "t1", title: "Valid Photo ID & Digital Tickets", who: "All Members" },
                  { id: "t2", title: "First-Aid & Motion Sickness Kit", who: "Rahul" },
                  { id: "t3", title: "Multi-Port Power Bank", who: "Ananya & Kabir" },
                ].map((t) => {
                  const done = Boolean(tasksDone[t.id]);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setTasksDone((prev) => ({ ...prev, [t.id]: !prev[t.id] }))
                      }
                      className="w-full flex items-center justify-between gap-2 rounded-xl border border-black/[0.05] bg-slate-50/70 px-3 py-2 text-left text-xs hover:bg-slate-100/80 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="h-4 w-4 text-slate-400 shrink-0" />
                        )}
                        <span
                          className={cn(
                            "font-medium",
                            done ? "line-through text-slate-400" : "text-slate-900"
                          )}
                        >
                          {t.title}
                        </span>
                      </span>
                      <span className="rounded-full bg-white border border-black/[0.06] px-2 py-0.5 text-[10px] font-medium text-slate-600 shrink-0">
                        {t.who}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200/70 bg-rose-50/60 px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                    <ShieldAlert className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Emergency Information Vault
                    </p>
                    <p className="text-[11px] text-slate-600">
                      District Hospital · Local Police · Cab Support
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white shrink-0">
                  <Phone className="h-3 w-3" /> 1-Tap Call
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
