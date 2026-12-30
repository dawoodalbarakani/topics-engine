import { NextResponse } from "next/server";
import { getQuranService } from "@/src/db/runtime";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const size = Number(url.searchParams.get("size") ?? "2");
  const limit = Number(url.searchParams.get("limit") ?? "50");
  if (!Number.isInteger(size) || size < 2 || size > 5 ||
      !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return NextResponse.json({
      error: { code: "VALIDATION_ERROR", message: "size must be 2-5 and limit must be 1-100" },
    }, { status: 400 });
  }
  return NextResponse.json({ data: getQuranService().patterns(size, limit) });
}
