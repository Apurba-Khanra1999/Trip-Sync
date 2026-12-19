import { describe, expect, it } from "vitest";
import {
  computeMemberBalances,
  simplifyDebts,
  splitExpense,
} from "@/lib/finance";

describe("TripSync Financial Engine", () => {
  it("splits an expense equally with deterministic remainder allocation", () => {
    const shares = splitExpense({
      totalMinor: 1000, // ₹10.00 across 3 people
      splitMethod: "equal",
      participants: [
        { userId: "u1" },
        { userId: "u2" },
        { userId: "u3" },
      ],
    });

    const sum = shares.reduce((acc, s) => acc + s.shareAmountMinor, 0);
    expect(sum).toBe(1000);
    expect(shares.map((s) => s.shareAmountMinor).sort()).toEqual([333, 333, 334]);
  });

  it("splits an expense unequally and rejects mismatched totals", () => {
    const shares = splitExpense({
      totalMinor: 400000,
      splitMethod: "unequal",
      participants: [
        { userId: "u1", amountMinor: 250000 },
        { userId: "u2", amountMinor: 150000 },
      ],
    });
    expect(shares[0].shareAmountMinor).toBe(250000);
    expect(shares[1].shareAmountMinor).toBe(150000);

    expect(() =>
      splitExpense({
        totalMinor: 400000,
        splitMethod: "unequal",
        participants: [
          { userId: "u1", amountMinor: 200000 },
          { userId: "u2", amountMinor: 100000 },
        ],
      })
    ).toThrow();
  });

  it("splits an expense by percentage (basis points totaling 10000)", () => {
    const shares = splitExpense({
      totalMinor: 10000,
      splitMethod: "percentage",
      participants: [
        { userId: "u1", percentageBps: 5000 },
        { userId: "u2", percentageBps: 3000 },
        { userId: "u3", percentageBps: 2000 },
      ],
    });
    expect(shares.map((s) => s.shareAmountMinor)).toEqual([5000, 3000, 2000]);
  });

  it("splits an expense proportionally by shares (2:1:1)", () => {
    const shares = splitExpense({
      totalMinor: 400000,
      splitMethod: "shares",
      participants: [
        { userId: "rahul", shareUnits: 2 },
        { userId: "amit", shareUnits: 1 },
        { userId: "priya", shareUnits: 1 },
      ],
    });
    expect(shares.map((s) => s.shareAmountMinor)).toEqual([
      200000, 100000, 100000,
    ]);
  });

  it("computes net member balances and simplifies debts deterministically", () => {
    const balances = computeMemberBalances({
      memberIds: ["rahul", "amit", "priya"],
      expenses: [
        {
          paidById: "rahul",
          amountMinor: 300000, // ₹3,000
          participants: [
            { userId: "rahul", shareAmountMinor: 100000 },
            { userId: "amit", shareAmountMinor: 120000 },
            { userId: "priya", shareAmountMinor: 80000 },
          ],
        },
      ],
      settlements: [
        // Pending settlements must NOT affect balances
        {
          payerId: "amit",
          receiverId: "rahul",
          amountMinor: 120000,
          status: "pending",
        },
      ],
    });

    const rahul = balances.find((b) => b.userId === "rahul")!;
    const amit = balances.find((b) => b.userId === "amit")!;
    const priya = balances.find((b) => b.userId === "priya")!;

    expect(rahul.netBalanceMinor).toBe(200000);
    expect(amit.netBalanceMinor).toBe(-120000);
    expect(priya.netBalanceMinor).toBe(-80000);

    const transfers = simplifyDebts(balances);
    expect(transfers).toEqual([
      { fromUserId: "amit", toUserId: "rahul", amountMinor: 120000 },
      { fromUserId: "priya", toUserId: "rahul", amountMinor: 80000 },
    ]);
  });

  it("updates balances when a settlement is completed", () => {
    const balances = computeMemberBalances({
      memberIds: ["rahul", "amit", "priya"],
      expenses: [
        {
          paidById: "rahul",
          amountMinor: 300000,
          participants: [
            { userId: "rahul", shareAmountMinor: 100000 },
            { userId: "amit", shareAmountMinor: 120000 },
            { userId: "priya", shareAmountMinor: 80000 },
          ],
        },
      ],
      settlements: [
        {
          payerId: "amit",
          receiverId: "rahul",
          amountMinor: 120000,
          status: "completed",
        },
      ],
    });

    expect(balances.find((b) => b.userId === "amit")!.netBalanceMinor).toBe(0);
    expect(balances.find((b) => b.userId === "rahul")!.netBalanceMinor).toBe(
      80000
    );
  });
});
