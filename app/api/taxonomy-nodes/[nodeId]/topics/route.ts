import { NextResponse } from "next/server";
import { assignTopicSchema } from "@/src/api/taxonomy-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getTaxonomyService } from "@/src/db/runtime";

type RouteContext = { params: Promise<{ nodeId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { nodeId } = await context.params;
    return NextResponse.json({ data: getTaxonomyService().listAssignedTopicIds(nodeId) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const { nodeId } = await context.params;
    const body: unknown = await request.json();
    const parsed = assignTopicSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error);
    getTaxonomyService().assignTopic(nodeId, parsed.data.topicId);
    return NextResponse.json({ data: { nodeId, topicId: parsed.data.topicId } }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const { nodeId } = await context.params;
    const topicId = new URL(request.url).searchParams.get("topicId");
    if (!topicId?.trim()) {
      return NextResponse.json({
        error: { code: "VALIDATION_ERROR", message: "topicId query parameter is required" },
      }, { status: 400 });
    }
    getTaxonomyService().unassignTopic(nodeId, topicId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
