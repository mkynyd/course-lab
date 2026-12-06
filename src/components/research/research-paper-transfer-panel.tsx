"use client";

import { useState } from "react";
import Link from "next/link";
import { Send } from "iconoir-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, FilterSelectContent, SelectItem, FilterSelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchJson } from "@/lib/api/client";
import { queryKeys } from "@/lib/query-keys";
import { usePaperWorkspaces } from "@/lib/hooks/use-papers";
import { useTransferResearchMaterials } from "@/lib/hooks/use-research";

interface RecommendedMaterials {
  sourceIds: string[];
  claimIds: string[];
  evidenceIds: string[];
}

export function ResearchPaperTransferPanel({ runId, workspaceId }: { runId: string; workspaceId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm"><Send aria-hidden width={16} height={16} />发送到论文</Button>
      </DialogTrigger>
      {open ? <TransferDialog runId={runId} workspaceId={workspaceId} /> : null}
    </Dialog>
  );
}

function TransferDialog({ runId, workspaceId }: { runId: string; workspaceId: string }) {
  const [destination, setDestination] = useState("");
  const candidates = useQuery({
    queryKey: queryKeys.research.transfer(runId),
    queryFn: async () => (await fetchJson<{ candidates: { recommended: RecommendedMaterials } }>(`/api/research/runs/${runId}/transfer`)).candidates.recommended,
  });
  const papers = usePaperWorkspaces();
  const transfer = useTransferResearchMaterials(runId, destination, workspaceId);
  const selection = candidates.data;
  const hasMaterials = Boolean(selection && (selection.sourceIds.length + selection.evidenceIds.length + selection.claimIds.length > 0));

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>发送到论文</DialogTitle>
        <DialogDescription>把研究资料存入一篇论文，方便写作时查阅。</DialogDescription>
      </DialogHeader>
      {candidates.isPending || papers.isPending ? <p role="status" className="text-sm text-text-secondary">正在加载可发送的资料和论文…</p> : null}
      {candidates.isError || papers.isError ? (
        <div role="alert" className="flex items-center gap-2 text-sm text-text-secondary">
          加载失败。<Button type="button" variant="ghost" size="sm" onClick={() => { void candidates.refetch(); void papers.refetch(); }}>重新加载</Button>
        </div>
      ) : null}
      {selection && <p className="text-sm text-text-secondary">{hasMaterials ? `${selection.sourceIds.length} 个来源 · ${selection.evidenceIds.length} 条证据 · ${selection.claimIds.length} 条已核验论点` : "这次研究还没有可发送的资料。"}</p>}
      {papers.data?.length ? (
        <Select value={destination} onValueChange={(value) => { setDestination(value); transfer.reset(); }} disabled={transfer.isPending}>
          <FilterSelectTrigger aria-label="选择论文" className="w-full"><SelectValue placeholder="选择论文" /></FilterSelectTrigger>
          <FilterSelectContent className="w-80">{papers.data.map((paper) => <SelectItem key={paper.id} value={paper.id}>{paper.name}</SelectItem>)}</FilterSelectContent>
        </Select>
      ) : papers.isSuccess ? (
        <p className="text-sm text-text-secondary">还没有可接收资料的论文。<Link href="/papers/typesetting" className="ml-1 text-[var(--color-accent)] hover:underline">去论文排版</Link></p>
      ) : null}
      {transfer.isError ? <p role="alert" className="text-sm text-[var(--color-danger)]">发送失败，请重试。</p> : null}
      {transfer.isSuccess ? (
        <p role="status" className="text-sm text-text-secondary">
          {transfer.data.createdCount ? `已添加 ${transfer.data.createdCount} 项研究资料。` : "这篇论文已保存这些资料。"}
          <Link href={`/papers/${destination}#research-materials`} className="ml-1 text-[var(--color-accent)] hover:underline">查看论文资料</Link>
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="primary" disabled={!destination || !hasMaterials || transfer.isPending || transfer.isSuccess} onClick={() => { if (selection) transfer.mutate(selection); }}>
          {transfer.isPending ? "发送中…" : "发送资料"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
