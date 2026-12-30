import { NextResponse } from "next/server";
import { createOntologyEvidenceSchema } from "@/src/api/ontology-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getOntologyGovernanceService, getOntologyService } from "@/src/db/runtime";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const { id } = await context.params;
    getOntologyService().get(id);
    return NextResponse.json({ data: getOntologyGovernanceService().listEvidence(id) });
  } catch (error) { return jsonError(error); }
}

export async function POST(request: Request, context: Context) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const { id } = await context.params;
    const parsed = createOntologyEvidenceSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error);
    getOntologyService().get(id);
    return NextResponse.json({ data: getOntologyGovernanceService().createEvidence({ ...parsed.data, ontologyId: id }) }, { status: 201 });
  } catch (error) { return jsonError(error); }
}
