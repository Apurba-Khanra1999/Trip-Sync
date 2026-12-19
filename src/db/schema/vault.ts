import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { trips } from "./trips";

export const tripEmergencyContacts = pgTable(
  "trip_emergency_contacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    createdById: text("created_by_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    category: text("category").default("emergency").notNull(), // emergency | medical | embassy | transport | accommodation | insurance | other
    phone: text("phone"),
    email: text("email"),
    address: text("address"),
    notes: text("notes"),
    isPrimary: boolean("is_primary").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("trip_emergency_contacts_trip_idx").on(table.tripId)]
);

export const tripResponsibilities = pgTable(
  "trip_responsibilities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    assignedToId: text("assigned_to_id").references(() => user.id, {
      onDelete: "set null",
    }),
    assignAllMembers: boolean("assign_all_members").default(false).notNull(),
    assignedById: text("assigned_by_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    category: text("category").default("packing").notNull(), // packing | booking | logistics | documents | gear | other
    notes: text("notes"),
    dueDate: timestamp("due_date", { withTimezone: true }),
    isCompleted: boolean("is_completed").default(false).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("trip_responsibilities_trip_assignee_idx").on(
      table.tripId,
      table.assignedToId
    ),
  ]
);

export const tripResponsibilityAssignees = pgTable(
  "trip_responsibility_assignees",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    responsibilityId: uuid("responsibility_id")
      .notNull()
      .references(() => tripResponsibilities.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("trip_resp_assignees_unique_idx").on(
      table.responsibilityId,
      table.userId
    ),
    index("trip_resp_assignees_user_idx").on(table.userId),
  ]
);
