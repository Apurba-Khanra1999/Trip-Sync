import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/session";
import { handleApiError } from "@/lib/api-error";
import {
  createTripWithDefaults,
  getUserTripsSummary,
} from "@/services/trips.service";

const coverImageSchema = z
  .string()
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("/api/uploads/cover") ||
      /^https?:\/\/.+/.test(val),
    "Cover image must be a valid URL or uploaded image"
  );

const createTripSchema = z.object({
  name: z.string().min(2, "Trip name is required").max(100),
  description: z.string().max(1000).optional(),
  coverImage: coverImageSchema.optional(),
  visibility: z.enum(["private", "invite_only"]).optional(),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  primaryDestination: z.string().min(2, "Primary destination is required").max(100),
  additionalDestinations: z.array(z.string()).optional(),
  timezone: z.string().optional(),
  currency: z.string().min(3).max(5).optional(),
  estimatedBudgetMinor: z.number().int().min(0).optional(),
  categoryBudgets: z
    .array(
      z.object({
        categoryName: z.string().min(1),
        budgetMinor: z.number().int().min(0),
      })
    )
    .optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    const summary = await getUserTripsSummary(session.user.id);
    return NextResponse.json(summary);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const data = createTripSchema.parse(body);

    const result = await createTripWithDefaults({
      userId: session.user.id,
      name: data.name,
      description: data.description,
      coverImage: data.coverImage || undefined,
      visibility: data.visibility,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      primaryDestination: data.primaryDestination,
      additionalDestinations: data.additionalDestinations,
      timezone: data.timezone,
      currency: data.currency,
      estimatedBudgetMinor: data.estimatedBudgetMinor,
      categoryBudgets: data.categoryBudgets,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
