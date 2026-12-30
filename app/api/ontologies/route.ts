import { NextResponse } from "next/server";
import { createOntologySchema } from "@/src/api/ontology-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getOntologyService } from "@/src/db/runtime";

export async function GET() {
  try { return NextResponse.json({ data: getOntologyService().list() }); }
  catch (error) { return jsonError(error); }
}

export async function POST(request: Request) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const parsed = createOntologySchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error);
    return NextResponse.json({ data: getOntologyService().create(parsed.data) }, { status: 201 });
  } catch (error) { return jsonError(error); }
}
