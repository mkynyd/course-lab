import {
  fromResponsesToolName,
  toResponsesToolName,
} from "@/lib/agent/providers/responses/serialize";

// Responses/Ark function names cannot contain dots. Preserve the historical
// DeepSeek native alias for web.search so existing transcripts stay valid.
const NATIVE_TOOL_NAMES: Record<string, string> = {
  "web.search": "web_search",
};
const INTERNAL_TOOL_NAMES = Object.fromEntries(
  Object.entries(NATIVE_TOOL_NAMES).map(([toolId, nativeName]) => [nativeName, toolId])
) as Record<string, string>;

export function toNativeToolName(toolId: string): string {
  return NATIVE_TOOL_NAMES[toolId] ?? toResponsesToolName(toolId);
}

export function fromNativeToolName(name: string): string {
  return INTERNAL_TOOL_NAMES[name] ?? fromResponsesToolName(name);
}
