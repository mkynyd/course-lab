import { IntelligentUIAuthoring } from "../src/lib/chat/intelligent-ui/authoring";
import { MAX_SNAPSHOT_BYTES } from "../src/lib/chat/intelligent-ui/surface-data";

async function main() {
  const parser = new IntelligentUIAuthoring();
  const decoder = new TextDecoder();
  let size = 0;
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_SNAPSHOT_BYTES * 4) throw new Error("输入超过 128 KiB");
    parser.push(decoder.decode(chunk, { stream: true }));
  }
  parser.push(decoder.decode());
  parser.finish();
  const surface = parser.snapshot("local-validation");
  const candidates = parser.repairCandidates();
  const diagnostics = parser.diagnostics();
  for (const { issues } of candidates) {
    for (const { group, node, path, expected } of issues) {
      console.error([group, node, path || "$"].filter(Boolean).join(" / ") + "：期望 " + expected);
    }
  }
  if (diagnostics?.rejection && !candidates.length) console.error(diagnostics.rejection);
  const accepted = surface?.groups.map(({ id }) => id) ?? [];
  console.log(accepted.length ? "已通过：" + accepted.join("、") : "没有可渲染的分组");
  if (!accepted.length || candidates.length || diagnostics?.ignoredBlocks) process.exitCode = 1;
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "无法读取智能界面");
  process.exitCode = 1;
});
