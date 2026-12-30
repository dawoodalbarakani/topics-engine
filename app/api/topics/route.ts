import { NextResponse } from "next/server";
import { createTopicSchema, listTopicsSchema } from "@/src/api/topic-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getTopicService } from "@/src/db/runtime";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const parsed = listTopicsSchema.safeParse({
      status: url.searchParams.get("status") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
    });
    if (!parsed.success) return jsonError(parsed.error);
    return NextResponse.json(getTopicService().list(parsed.data));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const body: unknown = await request.json();
    const parsed = createTopicSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error);
    const topic = getTopicService().create(parsed.data);
    return NextResponse.json({ data: topic }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
