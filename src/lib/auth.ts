import { createNeonAuth } from "@neondatabase/auth/next/server";

const baseUrl =
  process.env.NEON_AUTH_BASE_URL ||
  process.env.VITE_NEON_AUTH_URL ||
  process.env.NEXT_PUBLIC_NEON_AUTH_URL;

if (!baseUrl) {
  throw new Error(
    "NEON_AUTH_BASE_URL (or VITE_NEON_AUTH_URL) is required for Neon Auth"
  );
}

const cookieSecret =
  process.env.NEON_AUTH_COOKIE_SECRET || process.env.BETTER_AUTH_SECRET;

if (!cookieSecret || cookieSecret.length < 32) {
  throw new Error(
    "NEON_AUTH_COOKIE_SECRET (minimum 32 characters) is required for Neon Auth"
  );
}

export const auth = createNeonAuth({
  baseUrl,
  cookies: {
    secret: cookieSecret,
    sessionDataTtl: 300,
  },
});

export type Auth = typeof auth;
