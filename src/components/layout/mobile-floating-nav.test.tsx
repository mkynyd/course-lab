import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MobileFloatingNav } from "@/components/layout/mobile-floating-nav";

describe("MobileFloatingNav", () => {
  it("announces the closed mobile navigation independently of desktop collapse", () => {
    render(
      <MobileFloatingNav onMenuToggle={vi.fn()} mobileSidebarOpen={false} />
    );

    expect(screen.getByRole("button", { name: "打开导航" })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
  });

  it("announces the open drawer state", () => {
    render(<MobileFloatingNav onMenuToggle={vi.fn()} mobileSidebarOpen />);

    expect(screen.getByRole("button", { name: "关闭导航" })).toHaveAttribute(
      "aria-expanded",
      "true"
    );
  });

  it("keeps the drawer as the only navigation entry (no mode links)", () => {
    render(<MobileFloatingNav onMenuToggle={vi.fn()} />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("stays hidden on desktop viewports", () => {
    const { container } = render(<MobileFloatingNav />);

    expect(container.firstChild).toHaveClass("lg:hidden");
  });
});