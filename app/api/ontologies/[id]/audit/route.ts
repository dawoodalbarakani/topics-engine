import { NextResponse } from "next/server";
import { jsonError } from "@/src/api/http";
import { getOntologyGovernanceService, getOntologyService } from "@/src/db/runtime";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    getOntologyService().get(id);
    const raw = Number(new URL(request.url).searchParams.get("limit") ?? 100);
    const limit = Number.isFinite(raw) ? raw : 100;
    return NextResponse.json({ data: getOntologyGovernanceService().listAudit(id, limit) });
  } catch (error) { return jsonError(error); }
}
