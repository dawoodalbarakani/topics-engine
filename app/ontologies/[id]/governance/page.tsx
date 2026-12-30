import { notFound } from "next/navigation";
import { getOntologyGovernanceService, getOntologyService } from "@/src/db/runtime";
import { GovernanceWorkspace } from "../governance-workspace";

type Props = { params: Promise<{ id: string }> };
export const dynamic = "force-dynamic";

export default async function OntologyGovernancePage({ params }: Props) {
  const { id } = await params;
  const ontology = (() => { try { return getOntologyService().get(id); } catch { notFound(); } })();
  const [evidence, graph, audit] = [
    getOntologyGovernanceService().listEvidence(id),
    getOntologyService().getGraph(id),
    getOntologyGovernanceService().listAudit(id, 100),
  ];
  const relations = graph.edges.filter((edge) => !edge.inferred).map((edge) => ({
    id: edge.id, relationTypeLabel: edge.relationTypeLabel,
    subjectConceptId: edge.subjectConceptId, objectConceptId: edge.objectConceptId,
    reviewStatus: edge.reviewStatus,
    evidenceTitles: getOntologyGovernanceService().listRelationEvidence(id, edge.id).map((item) => item.evidence.title),
  }));
  return <GovernanceWorkspace ontologyId={ontology.id} initialEvidence={evidence} relations={relations} initialAudit={audit} />;
}
