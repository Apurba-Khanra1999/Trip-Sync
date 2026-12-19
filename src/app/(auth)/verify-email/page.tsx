"use client";

import { useState } from "react";
import Link from "next/link";
import { MailCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { sendVerificationEmail, useSession } from "@/lib/auth-client";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function VerifyEmailPage() {
  const { data: session } = useSession();
  const [sending, setSending] = useState(false);

  async function handleResend() {
    if (!session?.user?.email) {
      toast.error("Sign in first to resend your verification email.");
      return;
    }
    setSending(true);
    const res = await sendVerificationEmail({
      email: session.user.email,
      callbackURL: "/dashboard",
    });
    setSending(false);
    if (res.error) {
      toast.error(res.error.message || "Could not send verification email");
      return;
    }
    toast.success("Verification email sent!");
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-10">
      <div className="mb-6">
        <BrandLogo />
      </div>
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <MailCheck className="h-12 w-12 text-primary mx-auto mb-2" />
          <CardTitle className="text-2xl">Verify your email</CardTitle>
          <CardDescription>
            We sent a verification link to your email address. Click it to
            verify your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {session?.user && !session.user.emailVerified && (
            <Button
              onClick={handleResend}
              disabled={sending}
              className="w-full"
            >
              {sending && <Loader2 className="h-4 w-4 animate-spin" />}
              Resend Verification Email
            </Button>
          )}
          <Link href="/dashboard" className="block">
            <Button variant="outline" className="w-full">
              Go to Dashboard
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
