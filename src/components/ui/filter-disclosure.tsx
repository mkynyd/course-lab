import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function FilterDisclosure({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  return (
    <Button type="button" variant="secondary" size="sm" className="workspace-filter-control h-8 justify-self-start gap-2 px-3 text-sm font-normal"
      aria-expanded={expanded} onClick={onToggle}>
      筛选与排序
      <ChevronRight aria-hidden className={expanded ? "rotate-180" : undefined} />
    </Button>
  );
}
