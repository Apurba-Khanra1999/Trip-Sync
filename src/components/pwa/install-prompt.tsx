"use client";

import { useEffect, useState } from "react";
import { Download, PlusSquare, Share, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "tripsync_install_dismissed_at";
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true
  );
}

function isDismissedRecently(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function detectPlatform(): "ios" | "android" | "other-mobile" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const ua = window.navigator.userAgent || "";
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);
  if (isIOS) return "ios";
  if (/Android/i.test(ua)) return "android";
  if (/Mobi|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    return "other-mobile";
  }
  return "desktop";
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [mode, setMode] = useState<"native" | "ios" | "manual" | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (isStandaloneMode() || isDismissedRecently()) return;

    const platform = detectPlatform();
    let fallbackTimer: number | undefined;

    function handleBeforeInstallPrompt(e: Event) {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      setDeferredPrompt(promptEvent);
      setMode("native");
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
    }

    function handleAppInstalled() {
      setDeferredPrompt(null);
      setMode(null);
      toast.success("TripSync installed! Look for the shortcut on your home screen.");
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    if (platform === "ios") {
      fallbackTimer = window.setTimeout(() => setMode("ios"), 1200);
    } else if (platform === "android" || platform === "other-mobile") {
      fallbackTimer = window.setTimeout(() => {
        setMode((prev) => prev ?? "manual");
      }, 2500);
    }

    return () => {
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
    setMode(null);
  }

  async function handleInstall() {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setMode(null);
      }
      setDeferredPrompt(null);
    } catch {
      // ignore prompt cancellation errors
    } finally {
      setInstalling(false);
    }
  }

  if (!mode) return null;

  return (
    <div
      role="dialog"
      aria-label="Install TripSync App"
      className="fixed inset-x-3 bottom-20 md:bottom-6 md:left-auto md:right-6 md:w-96 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="rounded-3xl border border-black/[0.08] bg-white/95 backdrop-blur-xl p-4 shadow-[0_18px_48px_-12px_rgba(15,23,42,0.24)]">
        <div className="flex items-start gap-3">
          <img
            src="/icon-192.png"
            alt="TripSync"
            className="h-12 w-12 rounded-2xl shrink-0 shadow-sm"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground leading-tight">
                  Install TripSync App
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                  {mode === "native"
                    ? "Add a shortcut to your home screen for a fast, app-like experience."
                    : mode === "ios"
                      ? "Add TripSync to your iPhone or iPad Home Screen for instant access."
                      : "Add TripSync to your home screen from your browser menu."}
                </p>
              </div>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Dismiss install prompt"
                className="rounded-full p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground transition-colors cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {mode === "native" && (
              <div className="flex items-center gap-2 mt-3">
                <Button
                  size="sm"
                  onClick={handleInstall}
                  disabled={installing}
                  className="flex-1 rounded-full"
                >
                  <Download className="h-3.5 w-3.5" />
                  {installing ? "Installing..." : "Install App"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={dismiss}
                  className="rounded-full text-muted-foreground"
                >
                  Not now
                </Button>
              </div>
            )}

            {mode === "ios" && (
              <div className="mt-3 rounded-2xl bg-surface-muted/70 px-3 py-2.5 text-xs text-foreground space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary text-[10px] font-bold shrink-0">
                    1
                  </span>
                  <span className="inline-flex items-center gap-1 flex-wrap">
                    Tap the <strong>Share</strong> icon
                    <Share className="h-3.5 w-3.5 text-primary inline" />
                    in Safari
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary text-[10px] font-bold shrink-0">
                    2
                  </span>
                  <span className="inline-flex items-center gap-1 flex-wrap">
                    Tap <strong>Add to Home Screen</strong>
                    <PlusSquare className="h-3.5 w-3.5 text-primary inline" />
                  </span>
                </div>
              </div>
            )}

            {mode === "manual" && (
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-primary">
                  Menu (⋮) → Install app / Add to Home screen
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={dismiss}
                  className="h-7 px-2.5 rounded-full text-xs text-muted-foreground"
                >
                  Got it
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
