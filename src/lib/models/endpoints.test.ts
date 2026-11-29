import { describe, expect, it } from "vitest";
import {
  resolveBailianBaseUrl,
  resolveBailianEmbeddingEndpoint,
  resolveBailianOrigin,
} from "@/lib/models/endpoints";

describe("Bailian workspace-scoped endpoints", () => {
  it("uses the Beijing workspace host by default", () => {
    expect(resolveBailianOrigin("ws-test", undefined)).toBe(
      "https://ws-test.cn-beijing.maas.aliyuncs.com"
    );
    expect(resolveBailianBaseUrl(undefined, "ws-test", undefined)).toBe(
      "https://ws-test.cn-beijing.maas.aliyuncs.com/compatible-mode/v1"
    );
  });

  it("maps the Singapore region host", () => {
    expect(resolveBailianBaseUrl(undefined, "ws-test", "ap-southeast-1")).toBe(
      "https://ws-test.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1"
    );
  });

  it("lets an explicit base URL override region routing", () => {
    expect(
      resolveBailianBaseUrl("https://custom.example.com/v1/", "ws-test", "cn-beijing")
    ).toBe("https://custom.example.com/v1");
  });

  it("puts multimodal embedding on the workspace host", () => {
    expect(resolveBailianEmbeddingEndpoint(undefined, "ws-test", "cn-beijing")).toBe(
      "https://ws-test.cn-beijing.maas.aliyuncs.com/api/v1/services/embeddings/multimodal-embedding/multimodal-embedding"
    );
  });

  it("rejects unsupported regions with an explicit override hint", () => {
    expect(() => resolveBailianOrigin("ws-test", "cn-hongkong")).toThrow(
      /BAILIAN_BASE_URL/
    );
  });
});
