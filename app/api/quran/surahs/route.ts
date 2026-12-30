import { NextResponse } from "next/server";
import { getQuranService } from "@/src/db/runtime";

export async function GET() {
  return NextResponse.json({ data: getQuranService().listSurahs() });
}
