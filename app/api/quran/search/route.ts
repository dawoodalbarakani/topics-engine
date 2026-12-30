import { NextResponse } from "next/server";
import { getQuranService } from "@/src/db/runtime";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = url.searchParams.get("q") ?? "";
  const limit = Number(url.searchParams.get("limit") ?? "30");
  if (!query.trim() || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "A query and limit from 1 to 100 are required" } }, { status: 400 });
  }
  return NextResponse.json({ data: getQuranService().search(query, limit) });
}
