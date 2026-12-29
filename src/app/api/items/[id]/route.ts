import { NextResponse } from "next/server";
import { handleApiError, readJsonBody } from "@/app/api/_helpers";
import { getDb } from "@/lib/db";
import { ValidationError } from "@/lib/errors";
import { updateItem } from "@/lib/items";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const { id: rawId } = await context.params;
    if (!/^\d+$/.test(rawId)) {
      throw new ValidationError("Invalid item ID.");
    }
    const id = Number(rawId);
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new ValidationError("Invalid item ID.");
    }

    const body = await readJsonBody(request);
    const item = updateItem(getDb(), id, {
      name: body.name,
      pricePaise: body.pricePaise,
      stock: body.stock,
      version: body.version,
    });
    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error);
  }
}
