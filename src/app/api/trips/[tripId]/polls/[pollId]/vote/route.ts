import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tripPollOptions, tripPolls, tripPollVotes } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { AppError, handleApiError, NotFoundError } from "@/lib/api-error";
import { createNotification } from "@/services/notifications.service";

const voteSchema = z.object({
  optionId: z.string().uuid(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ tripId: string; pollId: string }> }
) {
  try {
    const session = await requireSession();
    const { tripId, pollId } = await context.params;
    const { trip } = await requireTripAccess(tripId, session.user.id, "member");

    const body = await req.json();
    const { optionId } = voteSchema.parse(body);

    const poll = await db.query.tripPolls.findFirst({
      where: and(eq(tripPolls.id, pollId), eq(tripPolls.tripId, tripId)),
    });
    if (!poll) throw new NotFoundError("Poll not found");

    if (poll.status !== "open") {
      throw new AppError("This poll is closed for voting", 400);
    }
    if (poll.closesAt && poll.closesAt < new Date()) {
      throw new AppError("This poll has expired", 400);
    }

    const option = await db.query.tripPollOptions.findFirst({
      where: and(
        eq(tripPollOptions.id, optionId),
        eq(tripPollOptions.pollId, pollId)
      ),
    });
    if (!option) throw new NotFoundError("Poll option not found");

    await db.transaction(async (tx) => {
      const existingVoteForOption = await tx.query.tripPollVotes.findFirst({
        where: and(
          eq(tripPollVotes.pollId, pollId),
          eq(tripPollVotes.optionId, optionId),
          eq(tripPollVotes.userId, session.user.id)
        ),
      });

      if (poll.allowMultiple) {
        if (existingVoteForOption) {
          await tx
            .delete(tripPollVotes)
            .where(eq(tripPollVotes.id, existingVoteForOption.id));
        } else {
          await tx.insert(tripPollVotes).values({
            pollId,
            optionId,
            userId: session.user.id,
          });
        }
      } else {
        // Single-choice: toggle off if clicking same option, otherwise replace previous vote
        await tx
          .delete(tripPollVotes)
          .where(
            and(
              eq(tripPollVotes.pollId, pollId),
              eq(tripPollVotes.userId, session.user.id)
            )
          );

        if (!existingVoteForOption) {
          await tx.insert(tripPollVotes).values({
            pollId,
            optionId,
            userId: session.user.id,
          });
        }
      }
    });

    if (poll.createdById !== session.user.id) {
      await createNotification({
        userId: poll.createdById,
        tripId,
        type: "poll_vote",
        title: `New vote in ${trip.name}`,
        body: `${session.user.name} voted on "${poll.title}"`,
        linkUrl: `/dashboard/trips/${tripId}/polls`,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
