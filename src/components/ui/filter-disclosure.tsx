import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";

export function FilterDisclosure({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  return (
    <Button type="button" variant="secondary" size="sm" className="h-8 justify-self-start text-sm"
      aria-expanded={expanded} onClick={onToggle}>
      筛选与排序
      <ChevronDown aria-hidden className={expanded ? "rotate-180" : undefined} />
    </Button>
  );
}
