import { describe, expect, it } from "vitest";
import { hasMinRole } from "@/lib/rbac";
import { computeTripStatus, formatMoney, toMinorUnits } from "@/lib/utils";
import { generateInviteCode, hashInvitationToken } from "@/services/trips.service";

describe("TripSync RBAC, Invitations & Status Rules", () => {
  it("enforces hierarchical RBAC permissions", () => {
    expect(hasMinRole("owner", "owner")).toBe(true);
    expect(hasMinRole("owner", "admin")).toBe(true);
    expect(hasMinRole("admin", "owner")).toBe(false);
    expect(hasMinRole("admin", "editor")).toBe(true);
    expect(hasMinRole("editor", "member")).toBe(true);
    expect(hasMinRole("member", "editor")).toBe(false);
  });

  it("generates formatted invitation codes and deterministic SHA-256 hashes", () => {
    const code = generateInviteCode();
    expect(code).toMatch(/^TRP-[A-Z2-9]{6}$/);
    const h1 = hashInvitationToken(code);
    const h2 = hashInvitationToken(code.toLowerCase());
    expect(h1).not.toBe(h2);
    expect(h1.length).toBe(64);
  });

  it("computes trip status from dates and archival state", () => {
    const pastStart = new Date("2020-01-01");
    const pastEnd = new Date("2020-01-05");
    expect(computeTripStatus(pastStart, pastEnd, "planning", null)).toBe(
      "completed"
    );
    expect(computeTripStatus(pastStart, pastEnd, "planning", new Date())).toBe(
      "archived"
    );
  });

  it("converts major/minor currency units accurately", () => {
    expect(toMinorUnits("1234.56", "INR")).toBe(123456);
    expect(toMinorUnits("1000", "JPY")).toBe(1000);
    expect(formatMoney(100000, "INR")).toContain("1,000.00");
  });
});
