import { NextResponse } from "next/server";
import { handleApiError, readJsonBody } from "@/app/api/_helpers";
import { getDb } from "@/lib/db";
import { createItem, listItems } from "@/lib/items";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const items = listItems(getDb());
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await readJsonBody(request);
    const item = createItem(getDb(), {
      name: body.name,
      pricePaise: body.pricePaise,
      stock: body.stock,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
