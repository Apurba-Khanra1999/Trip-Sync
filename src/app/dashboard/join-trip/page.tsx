"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function JoinTripPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not join trip");

      if (json.status === "pending") {
        toast.info("Join request sent! Waiting for trip owner approval.");
        router.push("/dashboard");
      } else {
        toast.success(`Joined ${json.tripName}!`);
        router.push(`/dashboard/trips/${json.tripId}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to join trip");
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto py-8">
      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Ticket className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl">Join a Trip</CardTitle>
          <CardDescription>
            Enter the invitation code shared by your trip organizer (e.g.,
            TRP-8X92KQ).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleJoin} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="inviteCode">Invitation Code</Label>
              <Input
                id="inviteCode"
                placeholder="TRP-8X92KQ"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="text-center font-mono text-base tracking-wider uppercase"
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Join Trip
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
