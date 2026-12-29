import { NextResponse } from "next/server";
import {
  AppError,
  ConflictError,
  InsufficientStockError,
  ValidationError,
} from "@/lib/errors";

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new ValidationError("Request body must be a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof InsufficientStockError) {
    return NextResponse.json(
      {
        error: error.message,
        shortages: error.shortages,
      },
      { status: error.statusCode }
    );
  }

  if (error instanceof ConflictError) {
    return NextResponse.json(
      {
        error: error.message,
        current: error.current,
      },
      { status: error.statusCode }
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode }
    );
  }

  console.error("Unexpected API error:", error);
  return NextResponse.json(
    { error: "Internal server error." },
    { status: 500 }
  );
}
