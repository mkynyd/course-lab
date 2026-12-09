import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectSample } from "./project-sample";

vi.mock("motion/react", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  useReducedMotion: () => true,
  motion: {
    div: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    button: ({ children, whileTap, transition, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { whileTap?: unknown; transition?: unknown }) => {
      void whileTap;
      void transition;
      return <button {...rest}>{children}</button>;
    },
  },
}));

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("ProjectSample", () => {
  it("opens the cited data and carries the same sample into the download", () => {
    render(<ProjectSample />);
    expect(screen.getByRole("heading", { name: "F = AB + AC + BC" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /三人表决器真值表/ }));
    expect(screen.getByRole("columnheader", { name: "F" })).toBeVisible();
    expect(window.location.search).toBe("?example=source");
    fireEvent.click(screen.getByRole("button", { name: "成果" }));
    expect(screen.getByRole("link", { name: /下载 Markdown/ })).toHaveAttribute("href", "/examples/majority-voter-report.md");
    expect(window.location.search).toBe("?example=result");
  });

  it("resumes the shared result and preserves the section anchor", () => {
    window.history.replaceState(null, "", "/home?example=result#features");
    render(<ProjectSample />);
    expect(screen.getByText("三人表决器实验报告")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "问答" }));
    expect(window.location.hash).toBe("#features");
    expect(window.location.search).toBe("");
    expect(screen.getByRole("heading", { name: "F = AB + AC + BC" })).toBeVisible();
  });
});
