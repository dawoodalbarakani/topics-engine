import { NextResponse } from "next/server";
import { createTaxonomySchema } from "@/src/api/taxonomy-schemas";
import { isMutationAuthorized, jsonError, unauthorizedResponse } from "@/src/api/http";
import { getTaxonomyService } from "@/src/db/runtime";

export async function GET() {
  try {
    return NextResponse.json({ data: getTaxonomyService().list() });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  if (!isMutationAuthorized(request)) return unauthorizedResponse();
  try {
    const body: unknown = await request.json();
    const parsed = createTaxonomySchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error);
    return NextResponse.json({ data: getTaxonomyService().create(parsed.data) }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
