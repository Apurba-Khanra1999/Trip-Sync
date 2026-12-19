import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "./index";
import {
  expenseCategories,
  tripEmergencyContacts,
  tripMembers,
  tripPollOptions,
  tripPolls,
  tripResponsibilities,
  tripResponsibilityAssignees,
  trips,
} from "./schema";

const DEFAULT_CATEGORIES = [
  { name: "Accommodation", icon: "bed", color: "#4F46E5", isDefault: true },
  { name: "Transportation", icon: "car", color: "#06B6D4", isDefault: true },
  { name: "Food and Drinks", icon: "utensils", color: "#F59E0B", isDefault: true },
  { name: "Shopping", icon: "shopping-bag", color: "#EC4899", isDefault: true },
  { name: "Activities", icon: "compass", color: "#16A34A", isDefault: true },
  { name: "Tickets", icon: "ticket", color: "#8B5CF6", isDefault: true },
  { name: "Fuel", icon: "fuel", color: "#EF4444", isDefault: true },
  { name: "Miscellaneous", icon: "receipt", color: "#64748B", isDefault: true },
];

const SAMPLE_POLL_TEMPLATES = [
  {
    title: "Which hotel should we book?",
    description: "Vote on our primary stay option for the trip.",
    category: "hotels",
    allowMultiple: false,
    options: [
      { label: "Boutique Heritage Resort", details: "Central location, breakfast included" },
      { label: "Scenic Mountain Villa", details: "Great views, group kitchen" },
      { label: "Cozy Budget Inn", details: "Best value near transit" },
    ],
  },
  {
    title: "Preferred transportation for local sightseeing",
    description: "Choose how we want to get around together.",
    category: "transportation",
    allowMultiple: false,
    options: [
      { label: "Private SUV / Tempo Traveller", details: "Door-to-door comfort" },
      { label: "Rental Scooters & Bikes", details: "Flexible & scenic" },
      { label: "Local Trains & Cabs", details: "Budget-friendly" },
    ],
  },
  {
    title: "Must-try restaurants & cafes",
    description: "Pick multiple spots you want on our food list.",
    category: "restaurants",
    allowMultiple: true,
    options: [
      { label: "Classic Local Bakery & Tea Room", details: "Morning breakfast spot" },
      { label: "Rooftop Sunset Bistro", details: "Dinner & live music" },
      { label: "Street Food Night Market", details: "Local delicacies" },
    ],
  },
];

async function seed() {
  console.log("Seeding default expense categories...");
  const existing = await db.select().from(expenseCategories);
  if (existing.length === 0) {
    await db.insert(expenseCategories).values(DEFAULT_CATEGORIES);
    console.log("Inserted 8 default expense categories.");
  } else {
    console.log("Default expense categories already exist.");
  }

  console.log("Checking sample polls for existing trips...");
  const allTrips = await db.select().from(trips);
  let pollsCreated = 0;

  for (const trip of allTrips) {
    const existingPolls = await db
      .select({ id: tripPolls.id })
      .from(tripPolls)
      .where(eq(tripPolls.tripId, trip.id));

    if (existingPolls.length === 0) {
      for (const tpl of SAMPLE_POLL_TEMPLATES) {
        const [poll] = await db
          .insert(tripPolls)
          .values({
            tripId: trip.id,
            createdById: trip.createdById,
            title: tpl.title,
            description: tpl.description,
            category: tpl.category,
            allowMultiple: tpl.allowMultiple,
            status: "open",
          })
          .returning();

        await db.insert(tripPollOptions).values(
          tpl.options.map((opt, idx) => ({
            pollId: poll.id,
            label: opt.label,
            details: opt.details,
            sortOrder: idx,
          }))
        );
        pollsCreated++;
      }
    }
  }

  console.log(`Seed complete. Created ${pollsCreated} sample polls.`);

  let contactsCreated = 0;
  let tasksCreated = 0;
  for (const trip of allTrips) {
    const existingContacts = await db
      .select({ id: tripEmergencyContacts.id })
      .from(tripEmergencyContacts)
      .where(eq(tripEmergencyContacts.tripId, trip.id));

    if (existingContacts.length === 0) {
      await db.insert(tripEmergencyContacts).values([
        {
          tripId: trip.id,
          createdById: trip.createdById,
          name: "National Emergency Helpline",
          category: "emergency",
          phone: "112",
          notes: "24/7 Police, Fire & Ambulance emergency dispatch",
          isPrimary: true,
        },
        {
          tripId: trip.id,
          createdById: trip.createdById,
          name: "Nearest District Hospital",
          category: "medical",
          phone: "+91 108",
          notes: "24-hour emergency trauma & medical care",
          isPrimary: false,
        },
        {
          tripId: trip.id,
          createdById: trip.createdById,
          name: "Trip Transport & Cab Support",
          category: "transport",
          phone: "+91 98000 00000",
          notes: "Local driver & station pickup contact",
          isPrimary: false,
        },
      ]);
      contactsCreated += 3;
    }

    const existingTasks = await db
      .select({ id: tripResponsibilities.id })
      .from(tripResponsibilities)
      .where(eq(tripResponsibilities.tripId, trip.id));

    if (existingTasks.length === 0) {
      const members = await db
        .select({ userId: tripMembers.userId })
        .from(tripMembers)
        .where(eq(tripMembers.tripId, trip.id));
      const memberIds =
        members.length > 0
          ? members.map((m) => m.userId)
          : [trip.createdById];

      const inserted = await db
        .insert(tripResponsibilities)
        .values([
          {
            tripId: trip.id,
            assignedToId: trip.createdById,
            assignAllMembers: false,
            assignedById: trip.createdById,
            title: "Bring First-Aid & Motion Sickness Kit",
            category: "packing",
            notes: "Bandages, pain relievers, ORS, and basic meds",
          },
          {
            tripId: trip.id,
            assignedToId: memberIds[0],
            assignAllMembers: true,
            assignedById: trip.createdById,
            title: "Carry Valid Photo ID & Digital Tickets",
            category: "documents",
            notes: "Required for every traveler at hotel check-in & transit",
          },
          {
            tripId: trip.id,
            assignedToId: trip.createdById,
            assignAllMembers: false,
            assignedById: trip.createdById,
            title: "Carry Multi-Port Power Bank & Extension Cord",
            category: "gear",
            notes: "For group charging on travel days",
          },
        ])
        .returning();

      const assigneeValues = [
        { responsibilityId: inserted[0].id, userId: trip.createdById },
        ...memberIds.map((uid) => ({
          responsibilityId: inserted[1].id,
          userId: uid,
        })),
        { responsibilityId: inserted[2].id, userId: trip.createdById },
      ];
      await db
        .insert(tripResponsibilityAssignees)
        .values(assigneeValues)
        .onConflictDoNothing();

      tasksCreated += 3;
    }
  }

  console.log(
    `Seeded ${contactsCreated} emergency contacts and ${tasksCreated} responsibilities.`
  );
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
