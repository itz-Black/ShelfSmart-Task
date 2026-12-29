import { NextResponse } from "next/server";
import { handleApiError, readJsonBody } from "@/app/api/_helpers";
import { createBill } from "@/lib/bills";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await readJsonBody(request);
    const result = createBill(getDb(), {
      lines: body.lines,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
