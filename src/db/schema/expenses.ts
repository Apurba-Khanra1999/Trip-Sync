import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { trips } from "./trips";

export const expenseCategories = pgTable(
  "expense_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tripId: uuid("trip_id").references(() => trips.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    icon: text("icon").default("receipt").notNull(),
    color: text("color").default("#4F46E5").notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("expense_categories_trip_idx").on(table.tripId)]
);

export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").default("INR").notNull(),
    categoryId: uuid("category_id").references(() => expenseCategories.id, {
      onDelete: "set null",
    }),
    categoryName: text("category_name").default("Miscellaneous").notNull(),
    expenseDate: timestamp("expense_date", { withTimezone: true })
      .defaultNow()
      .notNull(),
    paidById: text("paid_by_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    splitMethod: text("split_method").default("equal").notNull(), // equal | unequal | percentage | shares
    receiptUrl: text("receipt_url"),
    createdById: text("created_by_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("expenses_trip_date_idx").on(table.tripId, table.expenseDate),
    index("expenses_paid_by_idx").on(table.paidById),
  ]
);

export const expenseParticipants = pgTable(
  "expense_participants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    expenseId: uuid("expense_id")
      .notNull()
      .references(() => expenses.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    shareAmountMinor: integer("share_amount_minor").notNull(),
    sharePercentage: integer("share_percentage"), // basis points 0-10000
    shareUnits: integer("share_units"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("expense_participants_expense_user_uidx").on(
      table.expenseId,
      table.userId
    ),
    index("expense_participants_user_idx").on(table.userId),
  ]
);

export const expenseAuditLogs = pgTable(
  "expense_audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    expenseId: uuid("expense_id")
      .notNull()
      .references(() => expenses.id, { onDelete: "cascade" }),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    actorId: text("actor_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    action: text("action").notNull(), // created | updated | deleted
    previousData: jsonb("previous_data"),
    newData: jsonb("new_data"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("expense_audit_logs_trip_idx").on(table.tripId)]
);
