import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tripMembers, tripPollOptions, tripPolls, tripPollVotes, user } from "@/db/schema";
import { requireSession, requireTripAccess } from "@/lib/session";
import { handleApiError } from "@/lib/api-error";
import { logTripActivity } from "@/services/activity.service";
import { notifyTripMembers } from "@/services/notifications.service";

const POLL_CATEGORIES = [
  "destinations",
  "hotels",
  "restaurants",
  "activities",
  "travel_dates",
  "transportation",
  "custom",
] as const;

const createPollSchema = z.object({
  title: z.string().min(2, "Poll question is required").max(160),
  description: z.string().max(500).optional(),
  category: z.enum(POLL_CATEGORIES).default("destinations"),
  allowMultiple: z.boolean().default(false),
  closesAt: z.string().nullable().optional(),
  options: z
    .array(
      z.object({
        label: z.string().min(1).max(140),
        details: z.string().max(240).optional(),
      })
    )
    .min(2, "Provide at least 2 options")
    .max(15),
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

    const [polls, memberRows] = await Promise.all([
      db
        .select()
        .from(tripPolls)
        .where(eq(tripPolls.tripId, tripId))
        .orderBy(desc(tripPolls.createdAt)),
      db
        .select({
          userId: tripMembers.userId,
          name: user.name,
          image: user.image,
        })
        .from(tripMembers)
        .innerJoin(user, eq(tripMembers.userId, user.id))
        .where(eq(tripMembers.tripId, tripId)),
    ]);

    const totalMembers = Math.max(1, memberRows.length);

    if (polls.length === 0) {
      return NextResponse.json({
        polls: [],
        isOwner: role === "owner",
        currentUserId: session.user.id,
        members: memberRows,
        analytics: {
          totalPolls: 0,
          openPolls: 0,
          closedPolls: 0,
          totalVotesCast: 0,
          totalMembers: memberRows.length,
          overallParticipationRate: 0,
          categoryBreakdown: [],
        },
      });
    }

    const pollIds = polls.map((p) => p.id);

    const [options, votes] = await Promise.all([
      db
        .select()
        .from(tripPollOptions)
        .where(inArray(tripPollOptions.pollId, pollIds))
        .orderBy(asc(tripPollOptions.sortOrder)),
      db
        .select({
          id: tripPollVotes.id,
          pollId: tripPollVotes.pollId,
          optionId: tripPollVotes.optionId,
          userId: tripPollVotes.userId,
          userName: user.name,
          userImage: user.image,
        })
        .from(tripPollVotes)
        .innerJoin(user, eq(tripPollVotes.userId, user.id))
        .where(inArray(tripPollVotes.pollId, pollIds)),
    ]);

    const enrichedPolls = polls.map((poll) => {
      const pollOptions = options.filter((o) => o.pollId === poll.id);
      const pollVotes = votes.filter((v) => v.pollId === poll.id);
      const uniqueVoterIds = new Set(pollVotes.map((v) => v.userId));
      const uniqueVoters = uniqueVoterIds.size;
      const myVotedOptionIds = pollVotes
        .filter((v) => v.userId === session.user.id)
        .map((v) => v.optionId);

      const mappedOptions = pollOptions.map((opt) => {
        const optVotes = pollVotes.filter((v) => v.optionId === opt.id);
        return {
          ...opt,
          votesCount: optVotes.length,
          percentage:
            pollVotes.length > 0
              ? Math.round((optVotes.length / pollVotes.length) * 100)
              : 0,
          voters: optVotes.map((v) => ({
            userId: v.userId,
            name: v.userName,
            image: v.userImage,
          })),
        };
      });

      const maxVotes = Math.max(0, ...mappedOptions.map((o) => o.votesCount));
      const leaders =
        maxVotes > 0
          ? mappedOptions.filter((o) => o.votesCount === maxVotes)
          : [];

      return {
        ...poll,
        totalVotes: pollVotes.length,
        uniqueVoters,
        participationRate: Math.min(
          100,
          Math.round((uniqueVoters / totalMembers) * 100)
        ),
        nonVoters: memberRows.filter((m) => !uniqueVoterIds.has(m.userId)),
        leadingOptionLabels: leaders.map((l) => l.label),
        hasTie: leaders.length > 1,
        myVotedOptionIds,
        options: mappedOptions,
      };
    });

    const catMap = new Map<string, { category: string; polls: number; votes: number }>();
    for (const p of enrichedPolls) {
      const entry = catMap.get(p.category) ?? {
        category: p.category,
        polls: 0,
        votes: 0,
      };
      entry.polls += 1;
      entry.votes += p.totalVotes;
      catMap.set(p.category, entry);
    }

    const overallParticipationRate = Math.round(
      enrichedPolls.reduce((sum, p) => sum + p.participationRate, 0) /
        enrichedPolls.length
    );

    return NextResponse.json({
      polls: enrichedPolls,
      isOwner: role === "owner",
      currentUserId: session.user.id,
      members: memberRows,
      analytics: {
        totalPolls: enrichedPolls.length,
        openPolls: enrichedPolls.filter((p) => p.status === "open").length,
        closedPolls: enrichedPolls.filter((p) => p.status === "closed").length,
        totalVotesCast: votes.length,
        totalMembers: memberRows.length,
        overallParticipationRate,
        categoryBreakdown: Array.from(catMap.values()),
      },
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
    // ONLY the trip owner can organize & create polls
    const { trip } = await requireTripAccess(tripId, session.user.id, "owner");

    const body = await req.json();
    const data = createPollSchema.parse(body);

    const created = await db.transaction(async (tx) => {
      const [poll] = await tx
        .insert(tripPolls)
        .values({
          tripId,
          createdById: session.user.id,
          title: data.title.trim(),
          description: data.description?.trim() || null,
          category: data.category,
          allowMultiple: data.allowMultiple,
          closesAt: data.closesAt ? new Date(data.closesAt) : null,
          status: "open",
        })
        .returning();

      await tx.insert(tripPollOptions).values(
        data.options.map((opt, idx) => ({
          pollId: poll.id,
          label: opt.label.trim(),
          details: opt.details?.trim() || null,
          sortOrder: idx,
        }))
      );

      return poll;
    });

    await logTripActivity({
      tripId,
      actorId: session.user.id,
      actionType: "poll_created",
      entityType: "poll",
      entityId: created.id,
      summary: `created a poll "${created.title}"`,
    });

    await notifyTripMembers({
      tripId,
      excludeUserId: session.user.id,
      type: "poll_created",
      title: `New poll in ${trip.name}`,
      body: `${session.user.name} started a vote: "${created.title}"`,
      linkUrl: `/dashboard/trips/${tripId}/polls`,
      idempotencyPrefix: `poll-create-${created.id}`,
    });

    return NextResponse.json({ poll: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
