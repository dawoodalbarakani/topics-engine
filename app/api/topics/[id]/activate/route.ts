import { NextResponse } from "next/server";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getTopicService } from "@/src/db/runtime";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: getTopicService().activate(id) });
  } catch (error) {
    return jsonError(error);
  }
}
