/**
 * Provider endpoints. Leaf module: no provider-adapter imports, so one-shot
 * callers (titles, compression, enhancement, embeddings) resolve the same
 * host the streaming adapters use.
 *
 * Bailian moved to workspace-scoped domains for Beijing and Singapore:
 *   cn-beijing     https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com
 *   ap-southeast-1 https://{WorkspaceId}.ap-southeast-1.maas.aliyuncs.com
 * The shared dashscope host still works but is no longer the default.
 */

export const DEFAULT_ARK_BASE_URL = "https://ark.cn-beijing.volces.com/api/v3";
export const DEEPSEEK_RESPONSES_BASE_URL = "https://api.deepseek.com";

export type BailianRegion = "cn-beijing" | "ap-southeast-1";

const BAILIAN_REGION_HOSTS: Record<BailianRegion, string> = {
  "cn-beijing": "cn-beijing.maas.aliyuncs.com",
  "ap-southeast-1": "ap-southeast-1.maas.aliyuncs.com",
};

export function resolveBailianRegion(
  value = process.env.BAILIAN_REGION
): BailianRegion {
  const region = value?.trim() || "cn-beijing";
  if (region !== "cn-beijing" && region !== "ap-southeast-1") {
    throw new Error(
      `不支持的 BAILIAN_REGION：${region}（可选 cn-beijing / ap-southeast-1；其他地域请用 BAILIAN_BASE_URL 显式指定）`
    );
  }
  return region;
}

/** Workspace origin, e.g. https://ws-xxx.cn-beijing.maas.aliyuncs.com */
export function resolveBailianOrigin(
  workspaceId = process.env.BAILIAN_WORKSPACE_ID,
  region = process.env.BAILIAN_REGION
): string {
  const workspace = workspaceId?.trim();
  if (!workspace) {
    throw new Error("缺少 BAILIAN_WORKSPACE_ID");
  }
  return `https://${workspace}.${BAILIAN_REGION_HOSTS[resolveBailianRegion(region)]}`;
}

export function resolveArkBaseUrl(value = process.env.VOLCENGINE_ARK_BASE_URL) {
  return (value?.trim() || DEFAULT_ARK_BASE_URL).replace(/\/$/, "");
}

/**
 * Bailian OpenAI-compatible base URL. Explicit `BAILIAN_BASE_URL` wins, which
 * also covers regions without a documented workspace host (e.g. Hong Kong).
 */
export function resolveBailianBaseUrl(
  explicit = process.env.BAILIAN_BASE_URL,
  workspaceId = process.env.BAILIAN_WORKSPACE_ID,
  region = process.env.BAILIAN_REGION
): string {
  const trimmed = explicit?.trim();
  if (trimmed) return trimmed.replace(/\/$/, "");
  return `${resolveBailianOrigin(workspaceId, region)}/compatible-mode/v1`;
}

/**
 * Bailian native multimodal embedding endpoint. Docs place it on the same
 * workspace host under /api/v1, and `DASHSCOPE_EMBEDDING_ENDPOINT` still
 * overrides for non-Beijing/Singapore deployments.
 */
export function resolveBailianEmbeddingEndpoint(
  explicit = process.env.DASHSCOPE_EMBEDDING_ENDPOINT,
  workspaceId = process.env.BAILIAN_WORKSPACE_ID,
  region = process.env.BAILIAN_REGION
): string {
  const trimmed = explicit?.trim();
  if (trimmed) return trimmed;
  return `${resolveBailianOrigin(workspaceId, region)}/api/v1/services/embeddings/multimodal-embedding/multimodal-embedding`;
}

export function resolveDeepSeekBaseUrl(value = process.env.DEEPSEEK_BASE_URL) {
  return (value?.trim() || DEEPSEEK_RESPONSES_BASE_URL).replace(/\/$/, "");
}

export type ResponsesProvider = "volcengine" | "deepseek" | "bailian";

export function resolveResponsesBaseUrl(provider: ResponsesProvider): string {
  if (provider === "volcengine") return resolveArkBaseUrl();
  if (provider === "bailian") return resolveBailianBaseUrl();
  return resolveDeepSeekBaseUrl();
}
