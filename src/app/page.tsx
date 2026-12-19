import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  MessageSquare,
  Receipt,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: CalendarDays,
    title: "Day-Wise Itineraries",
    description:
      "Build collaborative timelines with locations, booking confirmations, and map pins.",
  },
  {
    icon: Receipt,
    title: "4-Way Bill Splitting",
    description:
      "Split equally, unequally, by percentage, or by shares with exact minor-unit math.",
  },
  {
    icon: Wallet,
    title: "Smart Debt Simplification",
    description:
      "Minimize group transfers with deterministic settlement suggestions and payment proofs.",
  },
  {
    icon: MessageSquare,
    title: "Real-Time Group Chat",
    description:
      "Coordinate in dedicated trip channels with attachments, locations, replies, and reactions.",
  },
  {
    icon: Users,
    title: "Role-Based Collaboration",
    description:
      "Invite friends with secure codes and manage Owner, Admin, Editor, and Member roles.",
  },
  {
    icon: ShieldCheck,
    title: "Budget & PDF Reports",
    description:
      "Track category budgets, view Recharts insights, and export complete PDF/CSV summaries.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo />
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-20 sm:pb-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3.5 py-1.5 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Plan Together. Travel Together. Split Smarter.
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Every trip, itinerary, and shared expense in{" "}
              <span className="text-primary">one place</span>
            </h1>
            <p className="mt-5 text-base text-muted-foreground sm:text-lg">
              TripSync combines collaborative itinerary planning, real-time group
              chat, and exact bill splitting so your group spends less time
              juggling spreadsheets and more time traveling.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/register" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto">
                  Start Planning Free
                </Button>
              </Link>
              <Link href="/login" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Sign in to Dashboard
                </Button>
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Exact minor-unit accounting
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Mobile-first & installable PWA
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Real-time group sync
              </span>
            </div>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-border bg-surface p-6 shadow-xs transition-all hover:border-primary/40 hover:shadow-md"
              >
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <f.icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold text-foreground">
                  {f.title}
                </h2>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  {f.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface py-8">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} TripSync. Plan Together. Travel Together. Split Smarter.</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-foreground transition-colors">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-foreground transition-colors">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
