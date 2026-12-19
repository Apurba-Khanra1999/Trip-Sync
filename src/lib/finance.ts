import { AppError } from "@/lib/api-error";

export type SplitMethod = "equal" | "unequal" | "percentage" | "shares";

export interface SplitParticipantInput {
  userId: string;
  amountMinor?: number;
  percentageBps?: number; // 100% = 10000 basis points
  shareUnits?: number;
}

export interface CalculatedShare {
  userId: string;
  shareAmountMinor: number;
  sharePercentage: number | null;
  shareUnits: number | null;
}

/**
 * Deterministic largest-remainder allocator (Hamilton method) for integer minor units.
 */
function allocateWithRemainder(
  totalMinor: number,
  weights: Array<{ userId: string; weight: number }>
): Map<string, number> {
  const totalWeight = weights.reduce((acc, w) => acc + w.weight, 0);
  if (totalWeight <= 0) {
    throw new AppError("Total split weight must be greater than zero", 400);
  }

  const allocations = new Map<string, number>();
  const remainders: Array<{ userId: string; remainder: number; index: number }> =
    [];

  let allocatedSum = 0;
  weights.forEach((item, index) => {
    const exactNumerator = totalMinor * item.weight;
    const base = Math.floor(exactNumerator / totalWeight);
    const remainder = exactNumerator % totalWeight;
    allocations.set(item.userId, base);
    allocatedSum += base;
    remainders.push({ userId: item.userId, remainder, index });
  });

  let leftover = totalMinor - allocatedSum;
  // Sort descending by remainder, then ascending by userId for determinism
  remainders.sort((a, b) => {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder;
    return a.userId.localeCompare(b.userId);
  });

  for (let i = 0; i < leftover; i++) {
    const target = remainders[i % remainders.length];
    allocations.set(target.userId, (allocations.get(target.userId) ?? 0) + 1);
  }

  return allocations;
}

export function splitExpense(params: {
  totalMinor: number;
  splitMethod: SplitMethod;
  participants: SplitParticipantInput[];
}): CalculatedShare[] {
  const { totalMinor, splitMethod, participants } = params;

  if (!Number.isInteger(totalMinor) || totalMinor <= 0) {
    throw new AppError("Expense amount must be a positive integer in minor units", 400);
  }

  if (participants.length === 0) {
    throw new AppError("At least one participant is required", 400);
  }

  // Ensure unique participants
  const seen = new Set<string>();
  for (const p of participants) {
    if (seen.has(p.userId)) {
      throw new AppError("Duplicate participant in expense split", 400);
    }
    seen.add(p.userId);
  }

  if (splitMethod === "equal") {
    const sorted = [...participants].sort((a, b) =>
      a.userId.localeCompare(b.userId)
    );
    const alloc = allocateWithRemainder(
      totalMinor,
      sorted.map((p) => ({ userId: p.userId, weight: 1 }))
    );
    return participants.map((p) => ({
      userId: p.userId,
      shareAmountMinor: alloc.get(p.userId) ?? 0,
      sharePercentage: null,
      shareUnits: null,
    }));
  }

  if (splitMethod === "unequal") {
    let sum = 0;
    const result: CalculatedShare[] = participants.map((p) => {
      const amt = p.amountMinor ?? -1;
      if (!Number.isInteger(amt) || amt < 0) {
        throw new AppError("All unequal split amounts must be non-negative integers", 400);
      }
      sum += amt;
      return {
        userId: p.userId,
        shareAmountMinor: amt,
        sharePercentage: null,
        shareUnits: null,
      };
    });

    if (sum !== totalMinor) {
      throw new AppError(
        `Unequal split sum (${sum}) must equal total expense (${totalMinor})`,
        400
      );
    }
    return result;
  }

  if (splitMethod === "percentage") {
    let totalBps = 0;
    for (const p of participants) {
      const bps = p.percentageBps ?? -1;
      if (!Number.isInteger(bps) || bps < 0 || bps > 10000) {
        throw new AppError("Percentage shares must be between 0% and 100%", 400);
      }
      totalBps += bps;
    }

    if (totalBps !== 10000) {
      throw new AppError("Percentage splits must total exactly 100%", 400);
    }

    const alloc = allocateWithRemainder(
      totalMinor,
      participants.map((p) => ({
        userId: p.userId,
        weight: p.percentageBps ?? 0,
      }))
    );

    return participants.map((p) => ({
      userId: p.userId,
      shareAmountMinor: alloc.get(p.userId) ?? 0,
      sharePercentage: p.percentageBps ?? 0,
      shareUnits: null,
    }));
  }

  if (splitMethod === "shares") {
    for (const p of participants) {
      const units = p.shareUnits ?? 0;
      if (!Number.isInteger(units) || units <= 0) {
        throw new AppError("Share units must be positive integers", 400);
      }
    }

    const alloc = allocateWithRemainder(
      totalMinor,
      participants.map((p) => ({
        userId: p.userId,
        weight: p.shareUnits ?? 0,
      }))
    );

    return participants.map((p) => ({
      userId: p.userId,
      shareAmountMinor: alloc.get(p.userId) ?? 0,
      sharePercentage: null,
      shareUnits: p.shareUnits ?? 1,
    }));
  }

  throw new AppError("Unsupported split method", 400);
}

export interface MemberBalanceSummary {
  userId: string;
  paidMinor: number;
  shareMinor: number;
  settlementsPaidMinor: number;
  settlementsReceivedMinor: number;
  netBalanceMinor: number;
}

export function computeMemberBalances(params: {
  memberIds: string[];
  expenses: Array<{
    paidById: string;
    amountMinor: number;
    participants: Array<{ userId: string; shareAmountMinor: number }>;
  }>;
  settlements: Array<{
    payerId: string;
    receiverId: string;
    amountMinor: number;
    status: string;
  }>;
}): MemberBalanceSummary[] {
  const map = new Map<string, MemberBalanceSummary>();

  for (const id of params.memberIds) {
    map.set(id, {
      userId: id,
      paidMinor: 0,
      shareMinor: 0,
      settlementsPaidMinor: 0,
      settlementsReceivedMinor: 0,
      netBalanceMinor: 0,
    });
  }

  const ensure = (id: string) => {
    if (!map.has(id)) {
      map.set(id, {
        userId: id,
        paidMinor: 0,
        shareMinor: 0,
        settlementsPaidMinor: 0,
        settlementsReceivedMinor: 0,
        netBalanceMinor: 0,
      });
    }
    return map.get(id)!;
  };

  for (const exp of params.expenses) {
    const payer = ensure(exp.paidById);
    payer.paidMinor += exp.amountMinor;

    for (const part of exp.participants) {
      const member = ensure(part.userId);
      member.shareMinor += part.shareAmountMinor;
    }
  }

  for (const stl of params.settlements) {
    if (stl.status !== "completed") continue;
    const payer = ensure(stl.payerId);
    const receiver = ensure(stl.receiverId);
    payer.settlementsPaidMinor += stl.amountMinor;
    receiver.settlementsReceivedMinor += stl.amountMinor;
  }

  const summaries: MemberBalanceSummary[] = [];
  for (const entry of map.values()) {
    entry.netBalanceMinor =
      entry.paidMinor -
      entry.shareMinor +
      entry.settlementsPaidMinor -
      entry.settlementsReceivedMinor;
    summaries.push(entry);
  }

  return summaries;
}

export interface SuggestedSettlement {
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
}

export function simplifyDebts(
  balances: Array<{ userId: string; netBalanceMinor: number }>
): SuggestedSettlement[] {
  const creditors = balances
    .filter((b) => b.netBalanceMinor > 0)
    .map((b) => ({ userId: b.userId, amount: b.netBalanceMinor }))
    .sort((a, b) =>
      b.amount !== a.amount
        ? b.amount - a.amount
        : a.userId.localeCompare(b.userId)
    );

  const debtors = balances
    .filter((b) => b.netBalanceMinor < 0)
    .map((b) => ({ userId: b.userId, amount: -b.netBalanceMinor }))
    .sort((a, b) =>
      b.amount !== a.amount
        ? b.amount - a.amount
        : a.userId.localeCompare(b.userId)
    );

  const transfers: SuggestedSettlement[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmount = Math.min(debtor.amount, creditor.amount);

    if (transferAmount > 0) {
      transfers.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amountMinor: transferAmount,
      });
    }

    debtor.amount -= transferAmount;
    creditor.amount -= transferAmount;

    if (debtor.amount === 0) i++;
    if (creditor.amount === 0) j++;
  }

  return transfers;
}
