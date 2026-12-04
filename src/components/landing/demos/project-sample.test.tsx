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
    expect(screen.getByRole("heading", { name: "截止频率约为 4.50 × 10¹⁴ Hz" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /光电效应测量/ }));
    expect(screen.getByText("0.84")).toBeVisible();
    expect(window.location.search).toBe("?example=source");
    fireEvent.click(screen.getByRole("button", { name: "成果" }));
    expect(screen.getByRole("link", { name: /下载 Markdown/ })).toHaveAttribute("href", "/examples/photoelectric-review.md");
    expect(window.location.search).toBe("?example=result");
  });

  it("resumes the shared result and preserves the section anchor", () => {
    window.history.replaceState(null, "", "/home?example=result#features");
    render(<ProjectSample />);
    expect(screen.getByText("光电效应实验复习提纲")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "问答" }));
    expect(window.location.hash).toBe("#features");
    expect(window.location.search).toBe("");
    expect(screen.getByRole("heading", { name: "截止频率约为 4.50 × 10¹⁴ Hz" })).toBeVisible();
  });
});
