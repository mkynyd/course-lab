"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Code2, Expand, MessageSquarePlus, Shrink } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Sandboxed self-contained HTML app (AppBlock equivalent). The model-written
 * document runs in an opaque-origin iframe with scripts but no same-origin and
 * a network-denying CSP, so it cannot reach the parent page, cookies or tokens.
 * Theme variables and base styles are injected so it follows the host design.
 */
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";

const THEME_MAP: Array<[string, string]> = [
  ["--viz-text", "--color-text-primary"],
  ["--viz-panel", "--color-surface"],
  ["--viz-bg", "--color-bg"],
  ["--viz-accent", "--color-accent"],
  ["--viz-muted", "--color-text-secondary"],
  ["--viz-border", "--color-border"],
];

function readTheme(): string {
  if (typeof document === "undefined") return "";
  const styles = getComputedStyle(document.documentElement);
  return THEME_MAP.map(([target, source]) => `${target}:${styles.getPropertyValue(source).trim() || "inherit"};`).join("");
}

function buildDocument(html: string, theme: string): string {
  const inject = `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><style>:root{${theme}}*{box-sizing:border-box}html,body{margin:0;padding:0}body{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans SC",sans-serif;color:var(--viz-text);background:var(--viz-panel);}</style>`;
  if (/<html[\s>]/i.test(html)) {
    if (/<head[\s>]/i.test(html)) return html.replace(/<head([^>]*)>/i, `<head$1>${inject}`);
    return html.replace(/<html([^>]*)>/i, `<html$1><head>${inject}</head>`);
  }
  return `<!doctype html><html><head>${inject}</head><body>${html}</body></html>`;
}

export function SandboxApp({ id, label, html, height, onDraft }: {
  id: string;
  label?: string;
  html: string;
  height?: number;
  onDraft?: (text: string) => void;
}) {
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const theme = useMemo(() => readTheme(), []);
  const srcDoc = useMemo(() => buildDocument(html, theme), [html, theme]);
  const baseHeight = height ?? 420;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(html);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <figure aria-labelledby={id} className="min-w-0 space-y-2">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <figcaption id={id} className="min-w-0 flex-1 text-sm leading-snug font-semibold [overflow-wrap:anywhere]">
          {label ?? "交互演示"}
        </figcaption>
        <div className="flex items-center gap-0.5">
          <Button type="button" size="icon" variant="ghost" className="size-8 rounded-full" aria-label="显示代码"
            aria-pressed={showCode} onClick={() => setShowCode((value) => !value)}>
            <Code2 aria-hidden="true" />
          </Button>
          <Button type="button" size="icon" variant="ghost" className="size-8 rounded-full" aria-label="复制代码" onClick={copy}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          </Button>
          <Button type="button" size="icon" variant="ghost" className="size-8 rounded-full" aria-label={expanded ? "退出全屏" : "全屏"}
            aria-pressed={expanded} onClick={() => setExpanded((value) => !value)}>
            {expanded ? <Shrink aria-hidden="true" /> : <Expand aria-hidden="true" />}
          </Button>
          {onDraft && (
            <Button type="button" size="icon" variant="ghost" className="size-8 rounded-full" aria-label="问后续问题"
              onClick={() => onDraft(`关于「${label ?? "交互演示"}」，我想继续了解：`)}>
              <MessageSquarePlus aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      <iframe
        title={label ?? "交互演示"}
        srcDoc={srcDoc}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        className="block w-full rounded-lg bg-[var(--color-surface)]"
        style={{ height: expanded ? "80vh" : baseHeight }}
      />
      {showCode && (
        <pre className="max-h-72 overflow-auto rounded-lg bg-[var(--color-surface)] p-3 text-xs leading-5 text-[var(--color-text-secondary)]">
          <code>{html}</code>
        </pre>
      )}
    </figure>
  );
}