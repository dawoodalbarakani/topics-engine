import { NextResponse } from "next/server";
import { getQuranService } from "@/src/db/runtime";

export async function GET(request: Request) {
  const word = new URL(request.url).searchParams.get("word") ?? "";
  if (!word.trim() || /\s/u.test(word.trim())) {
    return NextResponse.json({
      error: { code: "VALIDATION_ERROR", message: "Provide one Quran word" },
    }, { status: 400 });
  }
  try {
    return NextResponse.json({ data: getQuranService().wordFrequency(word) });
  } catch (error) {
    return NextResponse.json({
      error: { code: "VALIDATION_ERROR", message: error instanceof Error ? error.message : "Invalid query" },
    }, { status: 400 });
  }
}
