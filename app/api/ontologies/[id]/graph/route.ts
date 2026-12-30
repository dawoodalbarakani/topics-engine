import { NextResponse } from "next/server";
import { jsonError } from "@/src/api/http";
import { getOntologyService } from "@/src/db/runtime";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: getOntologyService().getGraph(id) });
  } catch (error) {
    return jsonError(error);
  }
}
