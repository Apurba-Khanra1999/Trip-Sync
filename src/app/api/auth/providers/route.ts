import { NextResponse } from "next/server";

export async function GET() {
  const neonAuthUrl =
    process.env.NEON_AUTH_BASE_URL ||
    process.env.VITE_NEON_AUTH_URL ||
    process.env.NEXT_PUBLIC_NEON_AUTH_URL;
  const baseUrl = process.env.BETTER_AUTH_URL || "http://localhost:3000";

  return NextResponse.json({
    googleEnabled: Boolean(neonAuthUrl),
    neonAuthEnabled: Boolean(neonAuthUrl),
    callbackUrl: `${baseUrl}/api/auth/callback/google`,
  });
}
