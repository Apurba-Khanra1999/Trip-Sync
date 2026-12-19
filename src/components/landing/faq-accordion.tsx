"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FaqItem {
  question: string;
  answer: string;
}

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="divide-y divide-black/[0.08] rounded-3xl border border-black/[0.08] bg-white overflow-hidden">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.question}>
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
            >
              <span className="text-sm sm:text-base font-semibold text-slate-900">
                {item.question}
              </span>
              <ChevronDown
                className={cn(
                  "h-4.5 w-4.5 text-slate-500 shrink-0 transition-transform duration-200",
                  isOpen && "rotate-180 text-indigo-600"
                )}
              />
            </button>
            {isOpen && (
              <div className="px-5 pb-5 sm:px-6 sm:pb-6 text-sm text-slate-600 leading-relaxed">
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
