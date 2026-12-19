import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  tripMembers,
  tripResponsibilities,
  tripResponsibilityAssignees,
} from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import {
  AppError,
  ForbiddenError,
  handleApiError,
  NotFoundError,
} from "@/lib/api-error";
import { createNotification } from "@/services/notifications.service";

const updateTaskSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  category: z
    .enum(["packing", "booking", "logistics", "documents", "gear", "other"])
    .optional(),
  assignedToIds: z.array(z.string().min(1)).optional(),
  assignedToId: z.string().min(1).optional(),
  assignAllMembers: z.boolean().optional(),
  notes: z.string().max(500).nullable().optional(),
  dueDate: z.string().nullable().optional(),
  isCompleted: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tripId: string; taskId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, taskId } = await context.params;
    const { role, trip } = await requireTripAccess(
      tripId,
      session.user.id,
      "member"
    );

    const existing = await db.query.tripResponsibilities.findFirst({
      where: and(
        eq(tripResponsibilities.id, taskId),
        eq(tripResponsibilities.tripId, tripId)
      ),
    });
    if (!existing) throw new NotFoundError("Responsibility not found");

    const assigneeRow = await db.query.tripResponsibilityAssignees.findFirst({
      where: and(
        eq(tripResponsibilityAssignees.responsibilityId, taskId),
        eq(tripResponsibilityAssignees.userId, session.user.id)
      ),
    });

    const isOwner = role === "owner";
    const isAssignee =
      existing.assignAllMembers ||
      Boolean(assigneeRow) ||
      existing.assignedToId === session.user.id;

    if (!isOwner && !isAssignee) {
      throw new ForbiddenError(
        "Only the trip owner or assigned member can update this task"
      );
    }

    const body = await req.json();
    const data = updateTaskSchema.parse(body);

    // Non-owner assignees can only toggle completion
    if (
      !isOwner &&
      (data.title !== undefined ||
        data.category !== undefined ||
        data.assignedToId !== undefined ||
        data.assignedToIds !== undefined ||
        data.assignAllMembers !== undefined ||
        data.notes !== undefined ||
        data.dueDate !== undefined)
    ) {
      throw new ForbiddenError(
        "Only the trip owner can modify task details or reassign"
      );
    }

    const updatingAssignees =
      data.assignAllMembers !== undefined ||
      data.assignedToIds !== undefined ||
      data.assignedToId !== undefined;

    let targetIds: string[] | null = null;
    if (updatingAssignees) {
      const members = await db
        .select({ userId: tripMembers.userId })
        .from(tripMembers)
        .where(eq(tripMembers.tripId, tripId));
      const memberSet = new Set(members.map((m) => m.userId));

      if (data.assignAllMembers) {
        targetIds = members.map((m) => m.userId);
      } else {
        targetIds = Array.from(
          new Set(
            data.assignedToIds?.length
              ? data.assignedToIds
              : data.assignedToId
                ? [data.assignedToId]
                : []
          )
        );
      }

      if (targetIds.length === 0) {
        throw new AppError("Select at least one member to assign", 400);
      }

      for (const uid of targetIds) {
        if (!memberSet.has(uid)) {
          throw new AppError(
            "All assignees must be members of this trip",
            400
          );
        }
      }
    }

    const existingAssignees = await db
      .select({ userId: tripResponsibilityAssignees.userId })
      .from(tripResponsibilityAssignees)
      .where(eq(tripResponsibilityAssignees.responsibilityId, taskId));
    const previousAssigneeIds = new Set(
      existingAssignees.map((a) => a.userId)
    );
    if (existing.assignedToId) {
      previousAssigneeIds.add(existing.assignedToId);
    }

    const updated = await db.transaction(async (tx) => {
      const [task] = await tx
        .update(tripResponsibilities)
        .set({
          ...(data.title !== undefined ? { title: data.title.trim() } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(targetIds !== null
            ? {
                assignedToId: targetIds[0] ?? null,
                assignAllMembers: Boolean(data.assignAllMembers),
              }
            : {}),
          ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
          ...(data.dueDate !== undefined
            ? { dueDate: data.dueDate ? new Date(data.dueDate) : null }
            : {}),
          ...(data.isCompleted !== undefined
            ? {
                isCompleted: data.isCompleted,
                completedAt: data.isCompleted ? new Date() : null,
              }
            : {}),
        })
        .where(eq(tripResponsibilities.id, taskId))
        .returning();

      if (targetIds !== null) {
        await tx
          .delete(tripResponsibilityAssignees)
          .where(eq(tripResponsibilityAssignees.responsibilityId, taskId));
        await tx.insert(tripResponsibilityAssignees).values(
          targetIds.map((userId) => ({
            responsibilityId: taskId,
            userId,
          }))
        );
      }

      return task;
    });

    if (targetIds !== null) {
      const newlyAssigned = targetIds.filter(
        (uid) => uid !== session.user.id && !previousAssigneeIds.has(uid)
      );
      await Promise.all(
        newlyAssigned.map((uid) =>
          createNotification({
            userId: uid,
            tripId,
            type: "responsibility_assigned",
            title: `New task assigned in ${trip.name}`,
            body: `${session.user.name} assigned you: "${updated.title}"`,
            linkUrl: `/dashboard/trips/${tripId}/tasks`,
          })
        )
      );
    }

    const detailsChanged =
      data.title !== undefined ||
      data.category !== undefined ||
      data.notes !== undefined ||
      data.dueDate !== undefined;

    if (detailsChanged) {
      const currentAssignees = targetIds ?? Array.from(previousAssigneeIds);
      const notifyIds = currentAssignees.filter(
        (uid) =>
          uid !== session.user.id &&
          (targetIds === null || previousAssigneeIds.has(uid))
      );
      await Promise.all(
        notifyIds.map((uid) =>
          createNotification({
            userId: uid,
            tripId,
            type: "responsibility_updated",
            title: `Task updated in ${trip.name}`,
            body: `${session.user.name} updated "${updated.title}"`,
            linkUrl: `/dashboard/trips/${tripId}/tasks`,
          })
        )
      );
    }

    if (
      data.isCompleted === true &&
      !existing.isCompleted &&
      existing.assignedById !== session.user.id
    ) {
      await createNotification({
        userId: existing.assignedById,
        tripId,
        type: "responsibility_completed",
        title: `Task completed in ${trip.name}`,
        body: `${session.user.name} completed "${updated.title}"`,
        linkUrl: `/dashboard/trips/${tripId}/tasks`,
      });
    }

    return NextResponse.json({ task: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ tripId: string; taskId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, taskId } = await context.params;
    await requireTripAccess(tripId, session.user.id, "owner");

    const [deleted] = await db
      .delete(tripResponsibilities)
      .where(
        and(
          eq(tripResponsibilities.id, taskId),
          eq(tripResponsibilities.tripId, tripId)
        )
      )
      .returning();

    if (!deleted) throw new NotFoundError("Responsibility not found");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
