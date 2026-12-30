import { NextResponse } from "next/server";
import { attachOntologyEvidenceSchema } from "@/src/api/ontology-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getOntologyGovernanceService } from "@/src/db/runtime";

type Context = { params: Promise<{ id: string; relationId: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const { id, relationId } = await context.params;
    return NextResponse.json({ data: getOntologyGovernanceService().listRelationEvidence(id, relationId) });
  } catch (error) { return jsonError(error); }
}

export async function POST(request: Request, context: Context) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const { id, relationId } = await context.params;
    const parsed = attachOntologyEvidenceSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error);
    return NextResponse.json({ data: getOntologyGovernanceService().attachEvidence({ ontologyId: id, relationId, ...parsed.data }) }, { status: 201 });
  } catch (error) { return jsonError(error); }
}
