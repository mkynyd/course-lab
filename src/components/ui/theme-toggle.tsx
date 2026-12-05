"use client";

import { useId, useSyncExternalStore } from "react";
import { motion } from "motion/react";
import { useTheme } from "@/components/ui/theme-provider";
import { Sun, Moon, Monitor, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const options = [
  { key: "light" as const, Icon: Sun, label: "浅色" },
  { key: "system" as const, Icon: Monitor, label: "跟随系统" },
  { key: "dark" as const, Icon: Moon, label: "深色" },
];

const subscribeToHydration = () => () => undefined;

export function ThemeToggle({ className, compact = false, settingsRow = false }: { settingsRow?: boolean; className?: string; compact?: boolean }) {
  const { theme = "system", setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false
  );

  const selectedTheme = mounted ? theme : "system";
  const pillId = useId();

  if (compact || settingsRow) {
    const active = options.find(({ key }) => key === selectedTheme) ?? options[1];
    const ActiveIcon = active.Icon;
    const menu = (
      <DropdownMenu modal={!settingsRow}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size={settingsRow ? "sm" : "icon-sm"}
            aria-label={settingsRow ? `主题，当前${active.label}` : "主题"}
            className={settingsRow
              ? "h-11 gap-1 rounded-full border border-[var(--color-border-light)] bg-[var(--color-interaction-hover)] px-3 font-normal sm:h-7"
              : cn("rounded-full", className)}
          >
            {settingsRow ? <>{active.label}<ChevronDown size={14} aria-hidden /></> : <ActiveIcon size={16} />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className={settingsRow ? "w-max" : undefined}>
          <DropdownMenuRadioGroup value={selectedTheme} onValueChange={setTheme}>
            {options.map(({ key, Icon, label }) => (
              <DropdownMenuRadioItem key={key} value={key} className="min-h-11 sm:min-h-8"><Icon size={14} />{label}</DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    );

    if (!settingsRow) return menu;

    return (
      <div className={cn("flex h-12 items-center gap-3 px-4 text-sm sm:h-9 sm:px-2.5", className)}>
        <ActiveIcon size={16} aria-hidden />
        <span className="flex-1">主题</span>
        {menu}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center rounded-full p-0.5",
        "bg-[var(--color-interaction-hover)]",
        className
      )}
      role="radiogroup"
      aria-label="主题"
    >
      {options.map(({ key, Icon, label }) => {
        const active = selectedTheme === key;
        return (
          <button
            key={key}
            role="radio"
            aria-checked={active}
            aria-label={label}
            onClick={() => setTheme(key)}
            className={cn(
              "relative isolate flex h-9 w-9 items-center justify-center rounded-full transition-[color,transform] duration-150 active:scale-[0.96] sm:h-8 sm:w-8",
              active
                ? "text-[var(--color-text-primary)]"
                : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            )}
          >
            {active && (
              <motion.span
                layoutId={pillId}
                transition={{ type: "spring", stiffness: 520, damping: 40 }}
                className="absolute inset-0 -z-10 rounded-full bg-[var(--color-panel)] shadow-[0_0_0_0.5px_rgb(15_23_42/0.03),0_1px_2px_rgb(15_23_42/0.05),0_2px_6px_rgb(15_23_42/0.06),0_6px_14px_rgb(15_23_42/0.07)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.05),0_1px_2px_rgb(0_0_0/0.26),0_2px_6px_rgb(0_0_0/0.24),0_6px_14px_rgb(0_0_0/0.22),inset_0_1px_0_rgb(255_255_255/0.06)]"
              />
            )}
            <Icon size={14} strokeWidth={2} />
          </button>
        );
      })}
    </div>
  );
}
