import { NextResponse } from "next/server";
import { jsonError } from "@/src/api/http";
import { getTaxonomyService } from "@/src/db/runtime";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: getTaxonomyService().get(id) });
  } catch (error) {
    return jsonError(error);
  }
}
