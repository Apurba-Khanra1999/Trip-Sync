"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Receipt,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { signIn, useSession } from "@/lib/auth-client";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  rememberMe: z.boolean().optional(),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { data: session } = useSession();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (session?.user) {
      window.location.assign("/dashboard");
    }
  }, [session?.user]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { rememberMe: true },
  });

  async function onSubmit(data: LoginForm) {
    try {
      const res = await signIn.email({
        email: data.email,
        password: data.password,
        rememberMe: data.rememberMe ?? true,
      });

      if (res?.error) {
        toast.error(res.error.message || "Invalid email or password");
        return;
      }

      toast.success("Welcome back to TripSync!");
      window.location.assign("/dashboard");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Invalid email or password"
      );
    }
  }

  async function handleGoogleLogin() {
    setGoogleLoading(true);
    try {
      const res = await signIn.social({
        provider: "google",
        callbackURL: "/dashboard",
      });
      if (res?.error) {
        toast.error(res.error.message || "Google sign-in failed. Please try again.");
        setGoogleLoading(false);
        return;
      }
      if (res?.data?.url) {
        window.location.assign(res.data.url);
      }
    } catch {
      toast.error("Google sign-in failed. Please try again.");
      setGoogleLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-background">
      {/* Left Showcase Panel (Desktop) */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-slate-900 p-10 text-white">
        <img
          src="https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1400&q=80"
          alt="Mountain lake travel"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-950/85 via-slate-900/65 to-indigo-900/80" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="rounded-full bg-white/15 backdrop-blur-md px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 border border-white/15">
            <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
            Plan Together. Travel Together. Split Smarter.
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h2 className="text-4xl font-bold tracking-tight leading-tight">
            Your group journeys, effortlessly organized.
          </h2>
          <p className="text-sm text-white/80 leading-relaxed">
            Build collaborative day-wise itineraries, chat with your travel crew
            in real time, and settle shared expenses down to the last paise.
          </p>

          {/* Floating Glass Preview Cards */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-2xl bg-white/12 backdrop-blur-xl border border-white/15 p-4 space-y-1.5">
              <CalendarDays className="h-5 w-5 text-indigo-300" />
              <p className="text-sm font-semibold">Day-Wise Plans</p>
              <p className="text-xs text-white/70">
                Timelines, maps & bookings in sync
              </p>
            </div>
            <div className="rounded-2xl bg-white/12 backdrop-blur-xl border border-white/15 p-4 space-y-1.5">
              <Receipt className="h-5 w-5 text-emerald-300" />
              <p className="text-sm font-semibold">4-Way Splitting</p>
              <p className="text-xs text-white/70">
                Equal, unequal, % & share math
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-5 text-xs text-white/70">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Zero spreadsheet chaos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Instant debt simplification
          </span>
        </div>
      </div>

      {/* Right Auth Form Panel (Mobile Travel Sheet + Desktop Form) */}
      <div className="flex flex-col lg:items-center lg:justify-center lg:px-8 lg:py-10">
        {/* Mobile Scenic Travel Hero Banner */}
        <div className="relative h-60 w-full overflow-hidden lg:hidden">
          <img
            src="https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=80"
            alt="Mountain lake travel"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-black/25" />

          <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-md border border-white/25 px-3 py-1.5 text-xs font-medium text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Explore
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-md border border-white/25 px-3 py-1 text-[11px] font-semibold text-white">
              <Compass className="h-3.5 w-3.5 text-indigo-200" />
              TripSync
            </span>
          </div>

          <div className="absolute inset-x-5 bottom-11 text-white space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
              Welcome Back Traveler
            </p>
            <h1 className="text-2xl font-bold tracking-tight">
              Pick up your next journey
            </h1>
          </div>
        </div>

        <div className="relative z-10 -mt-7 flex-1 rounded-t-[2rem] bg-background px-4 pt-6 pb-8 sm:px-6 lg:mt-0 lg:flex-none lg:w-full lg:max-w-[420px] lg:rounded-none lg:bg-transparent lg:p-0 space-y-5">
          {/* Desktop Brand Header */}
          <div className="hidden lg:flex flex-col items-center text-center space-y-2">
            <BrandLogo />
            <h1 className="text-3xl font-bold tracking-tight pt-2">
              Welcome back
            </h1>
            <p className="text-sm text-muted-foreground">
              Sign in to continue to your TripSync workspace
            </p>
          </div>

          {/* Mobile Quick Travel Pills */}
          <div className="flex items-center justify-center gap-2 lg:hidden">
            <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-black/[0.06] px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-2xs">
              <CalendarDays className="h-3 w-3 text-primary" />
              Itineraries
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-black/[0.06] px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-2xs">
              <Receipt className="h-3 w-3 text-success" />
              4-Way Split
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-black/[0.06] px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-2xs">
              <Sparkles className="h-3 w-3 text-amber-500" />
              Live Sync
            </span>
          </div>

          <div className="rounded-3xl border border-black/[0.06] bg-surface p-5 sm:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.03),0_12px_32px_-12px_rgba(15,23,42,0.1)] space-y-5">
            <Button
              type="button"
              variant="outline"
              className="w-full h-11 font-medium"
              onClick={handleGoogleLogin}
              disabled={googleLoading}
            >
              {googleLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
                  />
                </svg>
              )}
              Continue with Google
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                <span className="bg-surface px-3 text-muted-foreground">
                  Or sign in with email
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    className="pl-10 h-11 rounded-2xl"
                    {...register("email")}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-danger">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    className="pl-10 pr-10 h-11 rounded-2xl"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-3 text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-danger">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border accent-primary"
                  {...register("rememberMe")}
                />
                Keep me signed in on this device
              </label>

              <Button
                type="submit"
                className="w-full h-11 text-sm font-semibold"
                disabled={isSubmitting}
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSubmitting ? "Signing in..." : "Sign In"}
              </Button>
            </form>
          </div>

          <p className="text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-semibold text-primary hover:underline"
            >
              Create one free
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
