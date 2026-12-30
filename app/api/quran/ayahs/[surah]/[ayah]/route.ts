import { NextResponse } from "next/server";
import { jsonError } from "@/src/api/http";
import { getQuranService } from "@/src/db/runtime";

type Context = { params: Promise<{ surah: string; ayah: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const { surah, ayah } = await context.params;
    const surahNumber = Number(surah);
    const ayahNumber = Number(ayah);
    if (!Number.isInteger(surahNumber) || !Number.isInteger(ayahNumber) ||
        surahNumber < 1 || surahNumber > 114 || ayahNumber < 1) {
      return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid surah or ayah number" } }, { status: 400 });
    }
    return NextResponse.json({ data: getQuranService().getAyah(surahNumber, ayahNumber) });
  } catch (error) { return jsonError(error); }
}
