import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <BrandLogo />
        <h1 className="text-3xl font-bold">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">
          TripSync stores your account information, trip itineraries, shared
          expenses, and group messages securely in PostgreSQL to provide
          collaborative trip planning and expense splitting.
        </p>
        <p className="text-sm text-muted-foreground">
          Only members authorized for a trip can view its itinerary, documents,
          chat messages, and financial balances. You may update or delete your
          account at any time from your Profile Settings.
        </p>
        <Link href="/" className="inline-block text-sm text-primary hover:underline">
          ← Back to Home
        </Link>
      </div>
    </div>
  );
}
