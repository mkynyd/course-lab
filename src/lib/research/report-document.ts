export type ResearchAssertionType = "descriptive" | "comparative" | "generalized" | "causal" | "consensus";

export interface ReportStructureClaim {
  id: string;
  statement: string;
  questionId: string | null;
  questionTitle: string | null;
  evidenceRelations: Array<{ evidenceId: string; sourceSnapshotId: string; relation: string }>;
}

export function classifyResearchAssertion(statement: string): ResearchAssertionType {
  if (/(共识|一致|普遍认为|主流观点|多数研究)/.test(statement)) return "consensus";
  if (/(比较|相比|优于|低于|高于|差异|对照)/.test(statement)) return "comparative";
  if (/(导致|造成|引起|影响|因果|使得|使其)/.test(statement)) return "causal";
  if (/(通常|一般|所有|任何|普遍|必然|显著)/.test(statement)) return "generalized";
  return "descriptive";
}

/**
 * Build the structured, immutable report outline from consolidated Claims.
 * The Markdown body remains the readable rendering, while sections and
 * assertions keep the machine-addressable claim/evidence relationships.
 */
export function buildResearchReportStructure(claims: ReportStructureClaim[]) {
  const grouped = new Map<string, { id: string; title: string; claimRefs: string[]; evidenceIds: string[]; sourceSnapshotIds: string[] }>();
  const assertions = claims.map((claim) => ({
    id: `assertion-${claim.id}`,
    text: claim.statement,
    assertionType: classifyResearchAssertion(claim.statement),
    claimRefs: [claim.id],
    citationRefs: [...new Set(claim.evidenceRelations.flatMap((relation) => relation.sourceSnapshotId ? [relation.sourceSnapshotId] : []))],
    evidenceIds: [...new Set(claim.evidenceRelations.map((relation) => relation.evidenceId))],
  }));
  for (const claim of claims) {
    const groupId = claim.questionId ?? "unassigned";
    const section = grouped.get(groupId) ?? { id: `section-${groupId}`, title: claim.questionTitle ?? "研究结论", claimRefs: [], evidenceIds: [], sourceSnapshotIds: [] };
    section.claimRefs.push(claim.id);
    for (const relation of claim.evidenceRelations) {
      section.evidenceIds.push(relation.evidenceId);
      section.sourceSnapshotIds.push(relation.sourceSnapshotId);
    }
    section.evidenceIds = [...new Set(section.evidenceIds)];
    section.sourceSnapshotIds = [...new Set(section.sourceSnapshotIds)];
    grouped.set(groupId, section);
  }
  return { sections: [...grouped.values()], assertions };
}

export interface ResearchBriefEvidence {
  marker: string;
  questionId: string | null;
  sourceId: string;
  title: string | null;
  scope?: string | null;
  statement: string;
}

export function selectResearchBriefEvidence(evidence: ResearchBriefEvidence[]) {
  const groups = new Map<string | null, ResearchBriefEvidence[]>();
  for (const item of evidence) {
    if (!item.statement.trim()) continue;
    const group = groups.get(item.questionId) ?? [];
    if (group.length >= 3 || group.some((entry) => entry.sourceId === item.sourceId)) continue;
    group.push(item);
    groups.set(item.questionId, group);
  }
  return [...groups.values()].flat().slice(0, 24);
}

export function buildResearchEvidenceBrief(input: {
  questions: Array<{ id: string; title: string }>;
  evidence: ResearchBriefEvidence[];
  verifiedClaims?: Array<{ questionId: string | null; statement: string; qualifiers: string[]; markers: string[] }>;
}) {
  const plain = (text: string, max: number) =>
    text.replace(/\s+/g, " ").trim().slice(0, max).replace(/[\\`*_{}\[\]<>#|]/g, "\\$&");
  const evidence = selectResearchBriefEvidence(input.evidence);
  if (evidence.length === 0) return "## 暂无可引用的资料\n\n本次检索未找到足够的资料来回答研究问题。可以调整问题或补充来源后重试。";

  const verifiedClaims = input.verifiedClaims ?? [];
  const section = (title: string, questionId: string | null, items: ResearchBriefEvidence[]) => {
    const conclusions = verifiedClaims.filter((claim) => claim.questionId === questionId);
    const notes = conclusions.map((claim) => {
      const limits = claim.qualifiers.map((qualifier) => plain(qualifier, 300)).join("；");
      return `${plain(claim.statement, 700)} ${claim.markers.map((marker) => `[${marker}]`).join(" ")}${limits ? `\n\n适用范围：${limits}` : ""}`;
    });
    const excerptNotes = items.map((item) => `**${plain(item.title ?? "来源摘录", 160)}**　${plain(item.statement, 400)} [${item.marker}]`);
    const body = notes.length ? notes : ["这个问题暂缺可核验的结论。", ...excerptNotes];
    return [`## ${plain(title, 160)}`, ...body].join("\n\n");
  };
  const questionIds = new Set(input.questions.map((question) => question.id));
  const other = evidence.filter((item) => !item.questionId || !questionIds.has(item.questionId));
  return [
    verifiedClaims.length ? "以下按研究问题列出已核验的论点和资料缺口。跨来源的综合判断仍待核验。" : "以下是已保存的来源摘录。各摘录只代表对应来源的内容，综合结论仍待核验。",
    ...input.questions.map((question) => section(question.title, question.id, evidence.filter((item) => item.questionId === question.id))),
    ...(other.length ? [section("其他相关来源", null, other)] : []),
  ].join("\n\n");
}
