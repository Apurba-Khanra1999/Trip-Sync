import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  tripMembers,
  tripResponsibilities,
  tripResponsibilityAssignees,
  user,
} from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";
import { createNotification } from "@/services/notifications.service";

const CATEGORIES = [
  "packing",
  "booking",
  "logistics",
  "documents",
  "gear",
  "other",
] as const;

const createTaskSchema = z.object({
  title: z.string().min(2, "Task or item title is required").max(160),
  category: z.enum(CATEGORIES).default("packing"),
  assignedToIds: z.array(z.string().min(1)).optional(),
  assignedToId: z.string().min(1).optional(),
  assignAllMembers: z.boolean().optional().default(false),
  notes: z.string().max(500).optional(),
  dueDate: z.string().nullable().optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    const { role } = await requireTripAccess(
      tripId,
      session.user.id,
      "member"
    );

    const [rawTasks, members] = await Promise.all([
      db
        .select({
          id: tripResponsibilities.id,
          tripId: tripResponsibilities.tripId,
          title: tripResponsibilities.title,
          category: tripResponsibilities.category,
          notes: tripResponsibilities.notes,
          dueDate: tripResponsibilities.dueDate,
          isCompleted: tripResponsibilities.isCompleted,
          completedAt: tripResponsibilities.completedAt,
          assignedToId: tripResponsibilities.assignedToId,
          assignAllMembers: tripResponsibilities.assignAllMembers,
          assignedById: tripResponsibilities.assignedById,
          createdAt: tripResponsibilities.createdAt,
          legacyAssigneeName: user.name,
          legacyAssigneeImage: user.image,
        })
        .from(tripResponsibilities)
        .leftJoin(user, eq(tripResponsibilities.assignedToId, user.id))
        .where(eq(tripResponsibilities.tripId, tripId))
        .orderBy(
          asc(tripResponsibilities.isCompleted),
          desc(tripResponsibilities.createdAt)
        ),
      db
        .select({
          userId: tripMembers.userId,
          name: user.name,
          image: user.image,
          role: tripMembers.role,
        })
        .from(tripMembers)
        .innerJoin(user, eq(tripMembers.userId, user.id))
        .where(eq(tripMembers.tripId, tripId)),
    ]);

    const taskIds = rawTasks.map((t) => t.id);
    const assigneeRows =
      taskIds.length > 0
        ? await db
            .select({
              responsibilityId: tripResponsibilityAssignees.responsibilityId,
              userId: tripResponsibilityAssignees.userId,
              name: user.name,
              image: user.image,
            })
            .from(tripResponsibilityAssignees)
            .innerJoin(user, eq(tripResponsibilityAssignees.userId, user.id))
            .where(
              inArray(tripResponsibilityAssignees.responsibilityId, taskIds)
            )
        : [];

    const assigneesByTask = new Map<
      string,
      Array<{ userId: string; name: string; image: string | null }>
    >();
    for (const row of assigneeRows) {
      const list = assigneesByTask.get(row.responsibilityId) ?? [];
      list.push({ userId: row.userId, name: row.name, image: row.image });
      assigneesByTask.set(row.responsibilityId, list);
    }

    const tasks = rawTasks.map((t) => {
      const explicitAssignees = assigneesByTask.get(t.id) ?? [];
      let assignees = explicitAssignees;
      if (t.assignAllMembers) {
        assignees = members.map((m) => ({
          userId: m.userId,
          name: m.name,
          image: m.image,
        }));
      } else if (
        assignees.length === 0 &&
        t.assignedToId &&
        t.legacyAssigneeName
      ) {
        assignees = [
          {
            userId: t.assignedToId,
            name: t.legacyAssigneeName,
            image: t.legacyAssigneeImage,
          },
        ];
      }

      return {
        id: t.id,
        tripId: t.tripId,
        title: t.title,
        category: t.category,
        notes: t.notes,
        dueDate: t.dueDate,
        isCompleted: t.isCompleted,
        completedAt: t.completedAt,
        assignedToId: t.assignedToId,
        assignAllMembers: t.assignAllMembers,
        assignedById: t.assignedById,
        createdAt: t.createdAt,
        assignees,
      };
    });

    const isOwner = role === "owner";
    const visibleTasks = isOwner
      ? tasks
      : tasks.filter(
          (t) =>
            t.assignAllMembers ||
            t.assignees.some((a) => a.userId === session.user.id) ||
            t.assignedToId === session.user.id
        );

    return NextResponse.json({
      tasks: visibleTasks,
      members,
      isOwner,
      currentUserId: session.user.id,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId } = await context.params;
    // ONLY trip owner can assign responsibilities / items to bring
    const { trip } = await requireTripAccess(tripId, session.user.id, "owner");

    const body = await req.json();
    const data = createTaskSchema.parse(body);

    const members = await db
      .select({ userId: tripMembers.userId })
      .from(tripMembers)
      .where(eq(tripMembers.tripId, tripId));
    const memberSet = new Set(members.map((m) => m.userId));

    const targetIds = data.assignAllMembers
      ? members.map((m) => m.userId)
      : Array.from(
          new Set(
            data.assignedToIds?.length
              ? data.assignedToIds
              : data.assignedToId
                ? [data.assignedToId]
                : []
          )
        );

    if (targetIds.length === 0) {
      throw new AppError("Select at least one member to assign", 400);
    }

    for (const uid of targetIds) {
      if (!memberSet.has(uid)) {
        throw new AppError("All assignees must be members of this trip", 400);
      }
    }

    const created = await db.transaction(async (tx) => {
      const [task] = await tx
        .insert(tripResponsibilities)
        .values({
          tripId,
          assignedToId: targetIds[0] ?? null,
          assignAllMembers: Boolean(data.assignAllMembers),
          assignedById: session.user.id,
          title: data.title.trim(),
          category: data.category,
          notes: data.notes?.trim() || null,
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
        })
        .returning();

      await tx.insert(tripResponsibilityAssignees).values(
        targetIds.map((userId) => ({
          responsibilityId: task.id,
          userId,
        }))
      );

      return task;
    });

    await Promise.all(
      targetIds
        .filter((uid) => uid !== session.user.id)
        .map((uid) =>
          createNotification({
            userId: uid,
            tripId,
            type: "responsibility_assigned",
            title: `New task assigned in ${trip.name}`,
            body: `${session.user.name} assigned you: "${created.title}"`,
            linkUrl: `/dashboard/trips/${tripId}/tasks`,
          })
        )
    );

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "responsibility_assigned",
      entityType: "responsibility",
      entityId: created.id,
      summary: `assigned responsibility "${created.title}"`,
    });

    return NextResponse.json({ task: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
