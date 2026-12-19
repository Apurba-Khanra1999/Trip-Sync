"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Calendar, Loader2, MapPin, Ticket } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/lib/auth-client";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function InvitationTokenPage({
  params,
}: {
  params: Promise<{ "invitation-token": string }>;
}) {
  const resolved = use(params);
  const code = decodeURIComponent(resolved["invitation-token"]);
  const router = useRouter();
  const { data: session } = useSession();
  const [joining, setJoining] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["invite-preview", code],
    queryFn: async () => {
      const res = await fetch(`/api/join?code=${encodeURIComponent(code)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Invalid invitation");
      return json;
    },
  });

  async function handleJoin() {
    if (!session?.user) {
      router.push(`/login`);
      return;
    }
    setJoining(true);
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not join");
      if (json.status === "pending") {
        toast.info("Join request submitted for approval.");
        router.push("/dashboard");
      } else {
        toast.success(`Welcome to ${json.tripName}!`);
        router.push(`/dashboard/trips/${json.tripId}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to join");
      setJoining(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-10">
      <div className="mb-6">
        <BrandLogo />
      </div>
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <Ticket className="h-10 w-10 text-primary mx-auto mb-2" />
          <CardTitle>Trip Invitation</CardTitle>
          <CardDescription>Code: {code}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <p className="text-center text-sm text-muted-foreground py-6">
              Checking invitation...
            </p>
          ) : error ? (
            <div className="text-center space-y-3 py-4">
              <p className="text-sm text-danger">
                {(error as Error).message}
              </p>
              <Link href="/dashboard">
                <Button variant="outline">Back to Dashboard</Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-border p-4 space-y-2">
                <h3 className="text-lg font-semibold">{data.trip.name}</h3>
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  {data.trip.primaryDestination}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  {new Date(data.trip.startDate).toLocaleDateString()} –{" "}
                  {new Date(data.trip.endDate).toLocaleDateString()}
                </p>
              </div>
              {session?.user ? (
                <Button
                  className="w-full"
                  onClick={handleJoin}
                  disabled={joining || data.expired || data.exhausted}
                >
                  {joining && <Loader2 className="h-4 w-4 animate-spin" />}
                  {data.requiresApproval ? "Request to Join" : "Join Trip"}
                </Button>
              ) : (
                <div className="space-y-2">
                  <Link href="/login" className="block">
                    <Button className="w-full">Sign in to Join</Button>
                  </Link>
                  <Link href="/register" className="block">
                    <Button variant="outline" className="w-full">
                      Create Account
                    </Button>
                  </Link>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
