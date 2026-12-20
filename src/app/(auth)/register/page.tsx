"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Sparkles,
  User,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { signIn, signUp, useSession } from "@/lib/auth-client";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const registerSchema = z
  .object({
    name: z.string().min(2, "Full name must be at least 2 characters"),
    email: z.string().email("Enter a valid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: "You must accept the Terms and Privacy Policy",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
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
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  async function onSubmit(data: RegisterForm) {
    try {
      const res = await signUp.email({
        name: data.name,
        email: data.email,
        password: data.password,
        callbackURL: "/dashboard",
      });

      if (res?.error) {
        toast.error(res.error.message || "Could not create account");
        return;
      }

      toast.success("Account created! Welcome to TripSync.");
      window.location.assign("/dashboard");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create account"
      );
    }
  }

  async function handleGoogleSignUp() {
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
          src="https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1400&q=80"
          alt="Scenic mountain valley"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-950/85 via-slate-900/65 to-violet-950/80" />

        <div className="relative z-10">
          <div className="rounded-full bg-white/15 backdrop-blur-md px-3.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 border border-white/15">
            <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
            Plan Together. Travel Together. Split Smarter.
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h2 className="text-4xl font-bold tracking-tight leading-tight">
            Start your next adventure with zero friction.
          </h2>
          <p className="text-sm text-white/80 leading-relaxed">
            Create a trip in seconds, invite your crew with a code, set personal
            and group budgets, and track every expense transparently.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-2xl bg-white/12 backdrop-blur-xl border border-white/15 p-4 space-y-1.5">
              <MessageSquare className="h-5 w-5 text-sky-300" />
              <p className="text-sm font-semibold">Group Chat</p>
              <p className="text-xs text-white/70">
                Live trip channels & replies
              </p>
            </div>
            <div className="rounded-2xl bg-white/12 backdrop-blur-xl border border-white/15 p-4 space-y-1.5">
              <Wallet className="h-5 w-5 text-amber-300" />
              <p className="text-sm font-semibold">Smart Budgets</p>
              <p className="text-xs text-white/70">
                Group & personal caps with charts
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-5 text-xs text-white/70">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Free to start
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            PDF & CSV exports included
          </span>
        </div>
      </div>

      {/* Right Auth Form Panel (Mobile Travel Sheet + Desktop Form) */}
      <div className="flex flex-col lg:items-center lg:justify-center lg:px-8 lg:py-10">
        {/* Mobile Scenic Travel Hero Banner */}
        <div className="relative h-56 w-full overflow-hidden lg:hidden">
          <img
            src="https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80"
            alt="Scenic mountain valley"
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
              Start Your Adventure
            </p>
            <h1 className="text-2xl font-bold tracking-tight">
              Create your travel account
            </h1>
          </div>
        </div>

        <div className="relative z-10 -mt-7 flex-1 rounded-t-[2rem] bg-background px-4 pt-6 pb-8 sm:px-6 lg:mt-0 lg:flex-none lg:w-full lg:max-w-[440px] lg:rounded-none lg:bg-transparent lg:p-0 space-y-5">
          {/* Desktop Brand Header */}
          <div className="hidden lg:flex flex-col items-center text-center space-y-2">
            <BrandLogo />
            <h1 className="text-3xl font-bold tracking-tight pt-2">
              Create your account
            </h1>
            <p className="text-sm text-muted-foreground">
              Join TripSync to plan trips and split expenses smarter
            </p>
          </div>

          {/* Mobile Quick Travel Pills */}
          <div className="flex items-center justify-center gap-2 lg:hidden">
            <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-black/[0.06] px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-2xs">
              <MessageSquare className="h-3 w-3 text-sky-500" />
              Group Chat
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-black/[0.06] px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-2xs">
              <Wallet className="h-3 w-3 text-amber-500" />
              Smart Budgets
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface border border-black/[0.06] px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-2xs">
              <CheckCircle2 className="h-3 w-3 text-success" />
              Free
            </span>
          </div>

          <div className="rounded-3xl border border-black/[0.06] bg-surface p-5 sm:p-7 shadow-[0_1px_2px_rgba(15,23,42,0.03),0_12px_32px_-12px_rgba(15,23,42,0.1)] space-y-5">
            <Button
              type="button"
              variant="outline"
              className="w-full h-11 font-medium"
              onClick={handleGoogleSignUp}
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
              Sign up with Google
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                <span className="bg-surface px-3 text-muted-foreground">
                  Or register with email
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="name"
                    placeholder="Aarav Sharma"
                    className="pl-10 h-11 rounded-2xl"
                    {...register("name")}
                  />
                </div>
                {errors.name && (
                  <p className="text-xs text-danger">{errors.name.message}</p>
                )}
              </div>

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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Min 8 chars"
                      className="pl-10 pr-9 h-11 rounded-2xl"
                      {...register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-3 text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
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

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm</Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="Repeat"
                      className="pl-10 h-11 rounded-2xl"
                      {...register("confirmPassword")}
                    />
                  </div>
                  {errors.confirmPassword && (
                    <p className="text-xs text-danger">
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                    {...register("acceptTerms")}
                  />
                  <span>
                    I agree to the{" "}
                    <Link
                      href="/terms"
                      className="text-primary font-medium hover:underline"
                    >
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link
                      href="/privacy"
                      className="text-primary font-medium hover:underline"
                    >
                      Privacy Policy
                    </Link>
                  </span>
                </label>
                {errors.acceptTerms && (
                  <p className="text-xs text-danger">
                    {errors.acceptTerms.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full h-11 text-sm font-semibold"
                disabled={isSubmitting}
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSubmitting ? "Creating account..." : "Create Account"}
              </Button>
            </form>
          </div>

          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-primary hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
