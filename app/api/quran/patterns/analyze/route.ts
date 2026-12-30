import { NextResponse } from "next/server";
import { getQuranService } from "@/src/db/runtime";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const phrase = url.searchParams.get("phrase") ?? "";
  const limit = Number(url.searchParams.get("limit") ?? "100");
  const tokenCount = phrase.trim().split(/\s+/u).filter(Boolean).length;
  if (tokenCount < 2 || tokenCount > 6 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return NextResponse.json({
      error: { code: "VALIDATION_ERROR", message: "Provide a phrase of 2-6 words and a limit from 1 to 100" },
    }, { status: 400 });
  }
  return NextResponse.json({ data: getQuranService().analyzeSequence(phrase, limit) });
}
