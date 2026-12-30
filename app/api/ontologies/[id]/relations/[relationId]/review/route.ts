import { NextResponse } from "next/server";
import { reviewOntologyRelationSchema } from "@/src/api/ontology-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getOntologyGovernanceService } from "@/src/db/runtime";

type Context = { params: Promise<{ id: string; relationId: string }> };

export async function PATCH(request: Request, context: Context) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const { id, relationId } = await context.params;
    const parsed = reviewOntologyRelationSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error);
    return NextResponse.json({ data: getOntologyGovernanceService().reviewRelation({ ontologyId: id, relationId, ...parsed.data }) });
  } catch (error) { return jsonError(error); }
}
