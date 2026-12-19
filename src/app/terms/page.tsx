import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <BrandLogo />
        <h1 className="text-3xl font-bold">Terms of Service</h1>
        <p className="text-sm text-muted-foreground">
          By using TripSync, you agree to provide accurate trip and expense
          records when collaborating with group members and to respect the
          privacy and permissions of other travelers.
        </p>
        <p className="text-sm text-muted-foreground">
          TripSync provides expense tracking and settlement calculations as a
          collaborative record-keeping tool and does not directly process
          bank transfers.
        </p>
        <Link href="/" className="inline-block text-sm text-primary hover:underline">
          ← Back to Home
        </Link>
      </div>
    </div>
  );
}
