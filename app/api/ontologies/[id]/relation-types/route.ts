import { NextResponse } from "next/server";
import { createOntologyRelationTypeSchema } from "@/src/api/ontology-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getOntologyService } from "@/src/db/runtime";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: getOntologyService().listRelationTypes(id) });
  } catch (error) { return jsonError(error); }
}

export async function POST(request: Request, context: Context) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const { id: ontologyId } = await context.params;
    const parsed = createOntologyRelationTypeSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error);
    return NextResponse.json({
      data: getOntologyService().createRelationType({ ...parsed.data, ontologyId }),
    }, { status: 201 });
  } catch (error) { return jsonError(error); }
}
