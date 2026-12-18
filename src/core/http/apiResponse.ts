import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ConflictError } from "@/core/db/concurrency";

export function handleApiError(err: unknown) {
  if (err instanceof ConflictError) {
    return NextResponse.json(
      { error: err.message, code: "VERSION_CONFLICT" },
      { status: 409 }
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", details: err.flatten() },
      { status: 400 }
    );
  }
  if (err instanceof Error) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (err.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "You do not have permission to perform this action." },
        { status: 403 }
      );
    }
    if ("code" in err && (err as { code?: string }).code === "23505") {
      return NextResponse.json(
        { error: "A record with this unique code or name already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
  return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
}
