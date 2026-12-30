import { NextResponse } from "next/server";
import { getQuranService } from "@/src/db/runtime";

type Context = { params: Promise<{ topicId: string }> };

export async function GET(_request: Request, context: Context) {
  const { topicId } = await context.params;
  return NextResponse.json({ data: getQuranService().listAyahsForTopic(topicId) });
}
