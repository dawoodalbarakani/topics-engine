import { NextResponse } from "next/server";
import { createTaxonomyNodeSchema } from "@/src/api/taxonomy-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getTaxonomyService } from "@/src/db/runtime";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: getTaxonomyService().listNodes(id) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const { id: taxonomyId } = await context.params;
    const body: unknown = await request.json();
    const parsed = createTaxonomyNodeSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error);
    return NextResponse.json({
      data: getTaxonomyService().createNode({ ...parsed.data, taxonomyId }),
    }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
