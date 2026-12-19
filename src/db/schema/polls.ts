import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { trips } from "./trips";

export const tripPolls = pgTable(
  "trip_polls",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    createdById: text("created_by_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category").default("destinations").notNull(), // destinations | hotels | restaurants | activities | travel_dates | transportation | custom
    allowMultiple: boolean("allow_multiple").default(false).notNull(),
    status: text("status").default("open").notNull(), // open | closed
    closesAt: timestamp("closes_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("trip_polls_trip_status_idx").on(table.tripId, table.status)]
);

export const tripPollOptions = pgTable(
  "trip_poll_options",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pollId: uuid("poll_id")
      .notNull()
      .references(() => tripPolls.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    details: text("details"),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("trip_poll_options_poll_idx").on(table.pollId)]
);

export const tripPollVotes = pgTable(
  "trip_poll_votes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pollId: uuid("poll_id")
      .notNull()
      .references(() => tripPolls.id, { onDelete: "cascade" }),
    optionId: uuid("option_id")
      .notNull()
      .references(() => tripPollOptions.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("trip_poll_votes_poll_opt_user_uidx").on(
      table.pollId,
      table.optionId,
      table.userId
    ),
    index("trip_poll_votes_poll_idx").on(table.pollId),
  ]
);
