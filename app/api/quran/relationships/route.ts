import { NextResponse } from "next/server";
import { getQuranService } from "@/src/db/runtime";

export async function GET(request: Request) {
  const rawLimit = new URL(request.url).searchParams.get("limit") ?? "30";
  const limit = Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return NextResponse.json({
      error: { code: "VALIDATION_ERROR", message: "limit must be an integer from 1 to 100" },
    }, { status: 400 });
  }
  const analytics = getQuranService().analytics(limit);
  return NextResponse.json({
    data: {
      topicSurahCoverage: analytics.topicSurahCoverage,
      topicOverlaps: analytics.topicOverlaps,
    },
  });
}
