import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ auth: vi.fn(), key: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/data/provider-access", () => ({ getProviderApiKey: mocks.key }));
import { GET } from "./route";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({ user: { id: "owner" } });
  mocks.key.mockResolvedValue("secret-not-for-response");
  vi.stubEnv("BAILIAN_WORKSPACE_ID", "workspace");
});
afterEach(() => vi.unstubAllEnvs());

describe("chat model availability", () => {
  it("lists only the three public models and never exposes credentials", async () => {
    const response = await GET();
    const data = await response.json();
    expect(data).toEqual({
      models: ["deepseek-flash", "qwen3.8-flash", "qwen4-max"],
      defaultModel: "deepseek-flash",
      unavailableReasons: {},
    });
    expect(data.models).not.toContain("kimi-k3.1-pro");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(JSON.stringify(data)).not.toContain("secret-not-for-response");
    expect(mocks.key).toHaveBeenCalledWith("owner", "bailian");
  });

  it("explains a missing workspace", async () => {
    vi.stubEnv("BAILIAN_WORKSPACE_ID", "");
    const data = await (await GET()).json();
    expect(data.models).toEqual([]);
    expect(data.unavailableReasons["deepseek-flash"]).toContain("业务空间");
  });

  it("explains inaccessible credentials without exposing upstream errors", async () => {
    mocks.key.mockRejectedValue(new Error("private credential details"));
    const data = await (await GET()).json();
    expect(data.models).toEqual([]);
    expect(data.unavailableReasons["qwen3.8-flash"]).toContain("凭证");
    expect(JSON.stringify(data)).not.toContain("private credential details");
  });
});
