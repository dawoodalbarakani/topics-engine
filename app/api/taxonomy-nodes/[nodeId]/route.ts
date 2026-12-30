import { NextResponse } from "next/server";
import { moveTaxonomyNodeSchema } from "@/src/api/taxonomy-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getTaxonomyService } from "@/src/db/runtime";

type RouteContext = { params: Promise<{ nodeId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const { nodeId } = await context.params;
    const body: unknown = await request.json();
    const parsed = moveTaxonomyNodeSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error);
    return NextResponse.json({ data: getTaxonomyService().moveNode(nodeId, parsed.data.parentId) });
  } catch (error) {
    return jsonError(error);
  }
}
