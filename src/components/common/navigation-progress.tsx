"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);

  useEffect(() => {
    setNavigating(false);
  }, [pathname, searchParams]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = (e.target as HTMLElement | null)?.closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        target.getAttribute("target") === "_blank"
      ) {
        return;
      }
      if (href !== pathname) {
        setNavigating(true);
      }
    }
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [pathname]);

  if (!navigating) return null;

  return (
    <div className="fixed top-0 inset-x-0 z-50 h-0.5 bg-primary/20 overflow-hidden pointer-events-none">
      <div className="h-full w-1/2 bg-primary animate-pulse rounded-full" />
    </div>
  );
}
