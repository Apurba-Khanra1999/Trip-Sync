import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  index,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { trips } from "./trips";
import { expenses } from "./expenses";

export const settlements = pgTable(
  "settlements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    payerId: text("payer_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    receiverId: text("receiver_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").default("INR").notNull(),
    status: text("status").default("pending").notNull(), // pending | partially_settled | completed | rejected | disputed
    paymentMethod: text("payment_method"),
    referenceNumber: text("reference_number"),
    proofUrl: text("proof_url"),
    notes: text("notes"),
    confirmedById: text("confirmed_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("settlements_trip_status_idx").on(table.tripId, table.status),
    index("settlements_payer_idx").on(table.payerId),
    index("settlements_receiver_idx").on(table.receiverId),
  ]
);

export const settlementAllocations = pgTable(
  "settlement_allocations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    settlementId: uuid("settlement_id")
      .notNull()
      .references(() => settlements.id, { onDelete: "cascade" }),
    expenseId: uuid("expense_id").references(() => expenses.id, {
      onDelete: "set null",
    }),
    amountMinor: integer("amount_minor").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("settlement_allocations_settlement_idx").on(table.settlementId),
  ]
);
