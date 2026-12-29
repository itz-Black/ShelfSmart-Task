import { NextResponse } from "next/server";
import { handleApiError } from "@/app/api/_helpers";
import { getDb } from "@/lib/db";
import { getTodaySummary } from "@/lib/summary";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const summary = getTodaySummary(getDb());
    return NextResponse.json(summary);
  } catch (error) {
    return handleApiError(error);
  }
}
