import { NextResponse } from "next/server";
import { updateTopicSchema } from "@/src/api/topic-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getTopicService } from "@/src/db/runtime";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: getTopicService().get(id) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const parsed = updateTopicSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error);
    return NextResponse.json({ data: getTopicService().updateDescription(id, parsed.data.description) });
  } catch (error) {
    return jsonError(error);
  }
}
