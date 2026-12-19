import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Compass,
  Download,
  FileSpreadsheet,
  Lock,
  MapPin,
  Phone,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { InteractiveShowcase } from "@/components/landing/interactive-showcase";
import { FaqAccordion, type FaqItem } from "@/components/landing/faq-accordion";
import { Reveal } from "@/components/landing/reveal";

const SITE_URL = "https://tripsyncpro.vercel.app";

const DESTINATIONS = [
  {
    name: "Darjeeling Hills",
    days: "4 Days",
    budget: "₹32,000",
    members: 5,
    image:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Goa Beachfront",
    days: "5 Days",
    budget: "₹45,000",
    members: 6,
    image:
      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Swiss Alps & Como",
    days: "7 Days",
    budget: "₹1,80,000",
    members: 4,
    image:
      "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Ladakh Roadtrip",
    days: "8 Days",
    budget: "₹58,000",
    members: 6,
    image:
      "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Bali Island Escape",
    days: "6 Days",
    budget: "₹95,000",
    members: 4,
    image:
      "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Manali & Kasol",
    days: "4 Days",
    budget: "₹24,000",
    members: 7,
    image:
      "https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=900&q=80",
  },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Is TripSync free to use for group trips?",
    answer:
      "Yes. You can create trips, invite your travel group, build day-wise itineraries, run group polls, chat in real time, split expenses 4 ways, and settle balances for free.",
  },
  {
    question: "How does TripSync avoid rounding errors when splitting bills?",
    answer:
      "All financial values are stored and calculated in integer minor units (such as paise for INR) on the server inside database transactions. Any rounding remainder is allocated deterministically so every participant's share sums to the exact expense total.",
  },
  {
    question: "Can members see everyone else's dues or packing tasks?",
    answer:
      "No. TripSync uses role-scoped visibility. Regular members only see the balances, settlements, and packing responsibilities relevant to them, while the trip owner can manage the full group overview. Only the expense creator or trip owner can edit or delete an expense.",
  },
  {
    question: "Does TripSync work on iPhone and Android as an app?",
    answer:
      "Yes. TripSync is a mobile-first installable Progressive Web App (PWA). On Android Chrome you get a one-tap Install App prompt, and on iOS Safari you can add a TripSync home-screen shortcut in two taps — complete with quick actions for New Trip, Join Trip, and Notifications.",
  },
  {
    question: "How do I invite friends to join my trip?",
    answer:
      "Every trip generates a unique invitation code (like TRP-8X92KQ) and shareable link. Friends can join from any device, and trip owners can configure expiry limits, approve join requests, and assign Owner, Admin, Editor, or Member roles.",
  },
  {
    question: "Can I export a complete trip summary when the journey ends?",
    answer:
      "Yes. You can generate downloadable PDF trip reports and CSV exports covering expenses, member shares, category totals, and settlement history.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Create & Invite",
    text: "Set dates, destinations, and group budget in a clean 5-step flow. Share one invite code to bring the crew onboard.",
  },
  {
    step: "02",
    title: "Decide Together",
    text: "Run owner-managed polls for stays and dining, pin critical announcements in chat, and map every day on a dotted timeline.",
  },
  {
    step: "03",
    title: "Track Every Spend",
    text: "Log bills equally, unequally, by percentage, or by shares. Compare actual spend against group and personal budgets.",
  },
  {
    step: "04",
    title: "Settle in One Tap",
    text: "Let debt simplification compute the fewest transfers needed, record payment proofs, and export a final PDF report.",
  },
];

const COMPARISON_ROWS = [
  {
    topic: "Day-wise plans",
    before: "Scattered Google Docs & screenshots",
    after: "Interactive dotted timeline & trip calendar",
  },
  {
    topic: "Group decisions",
    before: "Endless WhatsApp scroll-backs",
    after: "Structured polls with live vote analytics",
  },
  {
    topic: "Splitting bills",
    before: "Manual spreadsheets & rounding fights",
    after: "4-way minor-unit split + debt simplification",
  },
  {
    topic: "Emergency contacts",
    before: "Buried in old emails",
    after: "1-tap Emergency Information Vault",
  },
  {
    topic: "Packing gear",
    before: "Who's bringing the power bank?",
    after: "Private member tasks & All-Members checklists",
  },
];

export default function HomePage() {
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "TripSync",
      url: SITE_URL,
      applicationCategory: "TravelApplication",
      operatingSystem: "Web, iOS, Android",
      description:
        "Collaborative trip planning and smart expense splitting platform featuring day-wise itineraries, 4-way bill splitting, group polls, real-time chat, emergency vault, packing tasks, and installable mobile PWA support.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      featureList: [
        "Day-wise itinerary timeline & calendar",
        "4-way bill splitting (equal, unequal, percentage, shares)",
        "Debt simplification & role-scoped balances",
        "Group voting and polls with analytics",
        "Real-time group chat with pinned messages",
        "Emergency Information Vault",
        "Multi-member and all-member packing tasks",
        "Group and personal trip budgets",
        "PDF and CSV trip report exports",
        "Installable mobile-first PWA",
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "TripSync",
      url: SITE_URL,
      logo: `${SITE_URL}/icon-512.png`,
      slogan: "Plan Together. Travel Together. Split Smarter.",
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo />
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#destinations"
              className="hover:text-slate-900 transition-colors"
            >
              Destinations
            </a>
            <a href="#tour" className="hover:text-slate-900 transition-colors">
              Product Tour
            </a>
            <a
              href="#compare"
              className="hover:text-slate-900 transition-colors"
            >
              Compare
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-900 transition-colors"
            >
              How It Works
            </a>
            <a href="#faq" className="hover:text-slate-900 transition-colors">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm" className="text-slate-700">
                Sign in
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="rounded-full px-4">
                Start Free
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Cinematic Photographic Split Hero */}
        <section className="relative overflow-hidden bg-white border-b border-black/[0.06]">
          <div className="mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 sm:pt-16 sm:pb-20 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3.5 py-1.5 text-xs font-semibold text-indigo-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  Plan Together. Travel Together. Split Smarter.
                </div>

                <h1 className="text-4xl font-bold tracking-[-0.04em] text-slate-900 leading-[1.04] sm:text-5xl lg:text-[3.75rem]">
                  Every journey,{" "}
                  <span className="relative inline-block text-indigo-600">
                    in sync
                    <span
                      className="absolute -bottom-1 left-0 right-0 h-2.5 rounded-full bg-indigo-200/60 -z-10"
                      aria-hidden="true"
                    />
                  </span>{" "}
                  from takeoff to settle.
                </h1>

                <p className="max-w-xl text-base sm:text-lg text-slate-600 leading-relaxed">
                  Stop juggling group chats, messy spreadsheets, and split-bill
                  apps. TripSync unites day-wise itineraries, group polls,
                  real-time chat, packing checklists, and exact 4-way expense
                  splitting in one fast mobile-first app.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <Link href="/register">
                    <Button
                      size="lg"
                      className="w-full sm:w-auto rounded-full px-7 shadow-[0_12px_30px_-10px_rgba(79,70,229,0.55)] transition-transform hover:-translate-y-0.5"
                    >
                      Start Planning Free
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <a href="#tour">
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full sm:w-auto rounded-full px-6 transition-transform hover:-translate-y-0.5"
                    >
                      Try Live Demo
                    </Button>
                  </a>
                </div>

                {/* Social Proof Strip */}
                <div className="flex flex-wrap items-center gap-4 pt-3">
                  <div className="flex -space-x-2.5">
                    {[
                      { init: "AK", bg: "bg-indigo-600" },
                      { init: "RS", bg: "bg-emerald-600" },
                      { init: "PM", bg: "bg-amber-500" },
                      { init: "NK", bg: "bg-sky-600" },
                    ].map((a) => (
                      <span
                        key={a.init}
                        className={`h-8 w-8 rounded-full ${a.bg} text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white`}
                      >
                        {a.init}
                      </span>
                    ))}
                  </div>
                  <div className="text-xs text-slate-600">
                    <p className="font-semibold text-slate-900">
                      Built for crews of 2 to 20+
                    </p>
                    <p>Free forever · Installable on iOS & Android</p>
                  </div>
                </div>
              </div>

              {/* Right Layered Photographic Collage */}
              <div className="lg:col-span-6 relative">
                {/* Secondary Tilted Coastal Photo Behind */}
                <div
                  className="hidden sm:block absolute -top-5 -right-3 w-56 h-72 rounded-[2rem] overflow-hidden border-4 border-white shadow-xl rotate-6 opacity-90"
                  aria-hidden="true"
                >
                  <img
                    src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80"
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </div>

                {/* Main Destination Photo Card */}
                <div className="group relative rounded-[2.25rem] overflow-hidden border border-black/[0.08] bg-slate-900 shadow-[0_30px_70px_-20px_rgba(15,23,42,0.28)] aspect-[4/4.3] sm:aspect-[4/3.8]">
                  <img
                    src="https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1400&q=80"
                    alt="Scenic alpine lake and mountain peaks for a TripSync group trip"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-black/15" />

                  {/* Top Glass Pill */}
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur-md px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-sm">
                      <Compass className="h-3.5 w-3.5 text-indigo-600" />
                      Lake Como & Alps · 6 Days
                    </span>
                    <span className="rounded-full bg-emerald-500/90 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-white shadow-sm">
                      Ongoing
                    </span>
                  </div>

                  {/* Bottom Photo Caption & Stats */}
                  <div className="absolute inset-x-4 bottom-4 sm:inset-x-6 sm:bottom-6 text-white space-y-3">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-white/75 uppercase tracking-wider">
                          Shared Trip Workspace
                        </p>
                        <p className="text-xl sm:text-2xl font-bold tracking-tight">
                          Summer Alpine Escape
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-white/75">Budget Used</p>
                        <p className="text-base font-bold tabular-nums">
                          71% · On Track
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Floating Glass Card #1: Expense Split */}
                <div className="animate-float-slow hidden sm:flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/95 backdrop-blur-xl px-4 py-3 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.22)] absolute -left-6 top-20 max-w-[240px]">
                  <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      Lakeside Dinner · ₹4,800
                    </p>
                    <p className="text-[11px] text-emerald-700 font-medium">
                      Split 4 ways · ₹1,200 each
                    </p>
                  </div>
                </div>

                {/* Floating Glass Card #2: Live Poll */}
                <div className="animate-float-delayed hidden sm:block rounded-2xl border border-black/[0.08] bg-white/95 backdrop-blur-xl p-3.5 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.22)] absolute -right-4 -bottom-5 w-60 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-bold text-indigo-700">
                      <BarChart3 className="h-3.5 w-3.5" /> Group Poll
                    </span>
                    <span className="text-slate-500">5/5 voted</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900">
                    Ferry to Bellagio at 9 AM?
                  </p>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full w-[86%] rounded-full bg-indigo-600" />
                  </div>
                  <p className="text-[10px] text-slate-500 flex items-center justify-between">
                    <span>Yes, book tickets</span>
                    <span className="font-bold text-slate-900">86%</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Infinite Destination Postcard Marquee */}
        <section
          id="destinations"
          className="border-b border-black/[0.06] bg-[#F8FAFC] py-8 overflow-hidden"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 mb-4 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
              Built for weekend roadtrips & international escapes
            </p>
            <Link
              href="/register"
              className="text-xs font-semibold text-indigo-600 hover:underline hidden sm:inline-flex items-center gap-1"
            >
              Create yours <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="animate-marquee gap-4 px-4">
            {[...DESTINATIONS, ...DESTINATIONS].map((d, idx) => (
              <Link
                key={`${d.name}-${idx}`}
                href="/register"
                className="group relative w-64 sm:w-72 h-40 rounded-3xl overflow-hidden border border-black/[0.06] shrink-0 shadow-sm hover:shadow-xl transition-all duration-300"
              >
                <img
                  src={d.image}
                  alt={d.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute top-3 right-3 rounded-full bg-white/90 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-semibold text-slate-900">
                  {d.days}
                </div>
                <div className="absolute inset-x-4 bottom-3.5 text-white">
                  <p className="text-sm font-bold tracking-tight flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-indigo-300" />
                    {d.name}
                  </p>
                  <p className="text-[11px] text-white/80 mt-0.5">
                    {d.members} travelers · Est. {d.budget}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Interactive Product Tour */}
        <section
          id="tour"
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 space-y-8"
        >
          <Reveal>
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Interactive Product Tour
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Click around the actual TripSync workflow.
              </h2>
              <p className="text-base text-slate-600">
                Every module is connected to the same trip, the same members,
                and one accurate database. Try toggling activities, switching
                split math, or voting in a live poll below.
              </p>
            </div>
          </Reveal>
          <Reveal delayMs={100}>
            <InteractiveShowcase />
          </Reveal>
        </section>

        {/* Photographic Split Story: Safety & Responsibilities */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
          <Reveal>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-[2.25rem] border border-black/[0.07] bg-white p-5 sm:p-8 lg:p-10 shadow-sm">
              <div className="lg:col-span-6 relative rounded-3xl overflow-hidden aspect-[4/3]">
                <img
                  src="https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80"
                  alt="Mountain lake roadtrip scenery"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex flex-col sm:flex-row gap-2.5">
                  <div className="flex-1 rounded-2xl bg-white/95 backdrop-blur-md p-3 shadow-lg flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                      <ShieldAlert className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        Emergency Vault
                      </p>
                      <p className="text-[10px] text-slate-600 truncate">
                        Hospital · Embassy · Driver
                      </p>
                    </div>
                    <Phone className="h-3.5 w-3.5 text-rose-600 ml-auto shrink-0" />
                  </div>
                  <div className="flex-1 rounded-2xl bg-white/95 backdrop-blur-md p-3 shadow-lg flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        Packing Tasks
                      </p>
                      <p className="text-[10px] text-slate-600 truncate">
                        Private per member
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-5 lg:pl-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
                  <Users className="h-3.5 w-3.5" />
                  Prepared & Protected
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Assign gear without noise. Keep emergency contacts one tap
                  away.
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  Trip owners can assign packing items or logistics to one
                  friend, a few people, or All Members at once — and each
                  member only sees their own checklist. Meanwhile, your
                  Emergency Information Vault keeps local hospitals, embassies,
                  and transport numbers ready for everyone.
                </p>
                <div className="pt-1">
                  <Link href="/register">
                    <Button variant="outline" className="rounded-full">
                      Try Tasks & Vault Free
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Before vs After Comparison */}
        <section
          id="compare"
          className="border-y border-black/[0.06] bg-white py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-10">
            <Reveal>
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                  Why Groups Switch
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                  Replace the spreadsheet-and-chat chaos.
                </h2>
              </div>
            </Reveal>

            <Reveal delayMs={80}>
              <div className="overflow-hidden rounded-3xl border border-black/[0.08]">
                <div className="hidden sm:grid sm:grid-cols-12 bg-slate-50 px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-black/[0.06]">
                  <span className="col-span-3">Trip Moment</span>
                  <span className="col-span-4">Without TripSync</span>
                  <span className="col-span-5 text-indigo-700">
                    With TripSync
                  </span>
                </div>
                <div className="divide-y divide-black/[0.06]">
                  {COMPARISON_ROWS.map((row) => (
                    <div
                      key={row.topic}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 px-5 py-4 sm:px-6 items-center hover:bg-slate-50/70 transition-colors"
                    >
                      <p className="sm:col-span-3 text-sm font-bold text-slate-900">
                        {row.topic}
                      </p>
                      <p className="sm:col-span-4 inline-flex items-center gap-2 text-sm text-slate-500">
                        <X className="h-4 w-4 text-rose-500 shrink-0" />
                        {row.before}
                      </p>
                      <p className="sm:col-span-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                        {row.after}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Specialized Capabilities Bento Grid */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 space-y-10">
          <Reveal>
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Built for Real Travel
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Details other travel apps forget.
              </h2>
            </div>
          </Reveal>

          <Reveal delayMs={80}>
            <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
              <div className="md:col-span-4 rounded-3xl border border-black/[0.07] bg-white p-6 sm:p-7 space-y-4 hover:-translate-y-0.5 hover:shadow-lg transition-all">
                <div className="h-11 w-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Wallet className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-bold tracking-tight text-slate-900">
                  Both Group & Personal Trip Budgets
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                  Owners manage the shared trip budget, while every traveler can
                  privately set and track their own personal spending cap with
                  real-time progress bars, daily spend curves, and category
                  breakdowns.
                </p>
              </div>

              <div className="md:col-span-2 rounded-3xl border border-black/[0.07] bg-slate-900 text-white p-6 sm:p-7 space-y-4 hover:-translate-y-0.5 hover:shadow-lg transition-all">
                <div className="h-11 w-11 rounded-2xl bg-white/10 text-white flex items-center justify-center">
                  <Lock className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold tracking-tight">
                  Role-Scoped Privacy
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Members only see the dues and packing tasks relevant to them.
                  Server-side checks enforce Owner, Admin, Editor, and Member
                  permissions everywhere.
                </p>
              </div>

              <div className="md:col-span-2 rounded-3xl border border-black/[0.07] bg-white p-6 space-y-3 hover:-translate-y-0.5 hover:shadow-lg transition-all">
                <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  PDF & CSV Exports
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Export complete trip reports, expense logs, and settlement
                  summaries in one click.
                </p>
              </div>

              <div className="md:col-span-2 rounded-3xl border border-black/[0.07] bg-white p-6 space-y-3 hover:-translate-y-0.5 hover:shadow-lg transition-all">
                <div className="h-10 w-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Live Activity Alerts
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Real-time notifications for task assignments, expenses,
                  settlements, polls, and chat so nobody misses an update.
                </p>
              </div>

              <div className="md:col-span-2 rounded-3xl border border-black/[0.07] bg-indigo-50/70 p-6 space-y-3 hover:-translate-y-0.5 hover:shadow-lg transition-all">
                <div className="h-10 w-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
                  <Smartphone className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Installable Mobile App
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  Add TripSync straight to your iPhone or Android home screen
                  with quick shortcuts for New Trip, Join, and Alerts.
                </p>
              </div>
            </div>
          </Reveal>
        </section>

        {/* 4-Step Editorial Workflow */}
        <section
          id="workflow"
          className="border-t border-black/[0.06] bg-white py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-10">
            <Reveal>
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                  How It Works
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                  From first idea to settled balances in four steps.
                </h2>
              </div>
            </Reveal>

            <Reveal delayMs={80}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {WORKFLOW_STEPS.map((s) => (
                  <div
                    key={s.step}
                    className="border-t-2 border-slate-900 pt-5 space-y-2.5"
                  >
                    <span className="text-xs font-bold tracking-widest text-indigo-600 tabular-nums">
                      STEP {s.step}
                    </span>
                    <h3 className="text-lg font-bold text-slate-900">
                      {s.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {s.text}
                    </p>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </section>

        {/* FAQ Section */}
        <section
          id="faq"
          className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24 space-y-8"
        >
          <Reveal>
            <div className="text-center space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Frequently Asked Questions
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Everything you want to know before inviting your group.
              </h2>
            </div>
          </Reveal>
          <Reveal delayMs={80}>
            <FaqAccordion items={FAQ_ITEMS} />
          </Reveal>
        </section>

        {/* Photographic Final CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2.25rem] px-6 py-16 sm:px-12 sm:py-20 text-center text-white shadow-2xl">
              <img
                src="https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=80"
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                aria-hidden="true"
              />
              <div
                className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px]"
                aria-hidden="true"
              />
              <div className="relative z-10 space-y-6">
                <h2 className="mx-auto max-w-2xl text-3xl sm:text-4xl font-bold tracking-tight">
                  Your next trip deserves one organized home.
                </h2>
                <p className="mx-auto max-w-xl text-sm sm:text-base text-slate-200 leading-relaxed">
                  Create your trip in under a minute, invite your friends with a
                  single code, and travel without chasing spreadsheets or
                  receipts.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <Link href="/register" className="w-full sm:w-auto">
                    <Button
                      size="lg"
                      className="w-full sm:w-auto rounded-full bg-indigo-500 hover:bg-indigo-400 text-white px-8 shadow-lg"
                    >
                      Create Free Account
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/login" className="w-full sm:w-auto">
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full sm:w-auto rounded-full border-white/30 bg-white/10 backdrop-blur-md text-white hover:bg-white/20 hover:text-white px-7"
                    >
                      <Download className="h-4 w-4" />
                      Sign in & Install App
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      {/* Structured Footer */}
      <footer className="border-t border-black/[0.06] bg-white py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <BrandLogo />
            <p className="text-xs text-slate-500">
              © {new Date().getFullYear()} TripSync. Plan Together. Travel
              Together. Split Smarter.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
            <a
              href="#destinations"
              className="hover:text-slate-900 transition-colors"
            >
              Destinations
            </a>
            <a href="#tour" className="hover:text-slate-900 transition-colors">
              Product Tour
            </a>
            <a href="#faq" className="hover:text-slate-900 transition-colors">
              FAQ
            </a>
            <Link
              href="/privacy"
              className="hover:text-slate-900 transition-colors"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="hover:text-slate-900 transition-colors"
            >
              Terms
            </Link>
            <a
              href="/llms.txt"
              className="hover:text-slate-900 transition-colors"
            >
              llms.txt
            </a>
            <a
              href="/sitemap.xml"
              className="hover:text-slate-900 transition-colors"
            >
              Sitemap
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
