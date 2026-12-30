import { NextResponse } from "next/server";
import { createOntologyRelationSchema } from "@/src/api/ontology-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getOntologyService } from "@/src/db/runtime";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const conceptId = new URL(request.url).searchParams.get("conceptId");
    if (!conceptId?.trim()) {
      return NextResponse.json({
        error: { code: "VALIDATION_ERROR", message: "conceptId query parameter is required" },
      }, { status: 400 });
    }
    return NextResponse.json({
      data: getOntologyService().listRelationsForConcept(id, conceptId),
    });
  } catch (error) { return jsonError(error); }
}

export async function POST(request: Request, context: Context) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const { id: ontologyId } = await context.params;
    const parsed = createOntologyRelationSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error);
    return NextResponse.json({
      data: getOntologyService().createRelation({ ...parsed.data, ontologyId }),
    }, { status: 201 });
  } catch (error) { return jsonError(error); }
}
