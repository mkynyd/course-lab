import { describe, expect, it } from "vitest";
import { applyUIRepair, IntelligentUIAuthoring } from "./authoring";
import { makeSurface, readUIGroup } from "./catalog";
import { reviseUIGroups } from "./revision";
import { materializeIntelligentUI } from "./static-markdown";
import { markdownToSlides } from "@/lib/export/markdown-to-office";

const wrap = (record: unknown) => ":::lumen-ui v1 inline\n" + JSON.stringify(record) + "\n:::end-lumen-ui\n";
const flow = {
  id: "drift",
  fallback: "按顺序核验参数",
  nodes: [{
    id: "flow", type: "flow", props: { nodes: [
      { id: "input", label: "设置参数" },
      { id: "output", label: "读取结果", tone: "primary" },
    ] },
  }],
};

describe("intelligent UI workflow", () => {
  it("recognizes the malformed delimiter, sends field-level receipts, and keeps Markdown", () => {
    const malformed = {
      ...flow, nodes: [{ ...flow.nodes[0], props: { nodes: [
        flow.nodes[0].props.nodes[0], { ...flow.nodes[0].props.nodes[1], tone: "warning" },
      ] } }],
    };
    const parser = new IntelligentUIAuthoring();
    const content = "先说结论。\n" + wrap(malformed).replace(":::lumen-ui", "\x60\x60\x60lumen-ui") + "再说原因。";
    const chunks = [...content].map((part) => parser.push(part).text);
    expect(chunks.join("") + parser.finish().text).toBe("先说结论。\n再说原因。");
    expect(parser.snapshot("answer")).toBeNull();
    expect(parser.repairCandidates()[0].issues).toContainEqual({
      group: "drift", node: "flow", path: "nodes.0.props.nodes.1.tone", expected: "default | primary",
    });
    expect(applyUIRepair(wrap(flow), [], parser.repairCandidates(), "answer")?.groups[0]).toEqual(flow);
  });

  it("records a malformed first line even when its nesting exceeds the parser limit", () => {
    let value: unknown = 1;
    for (let depth = 0; depth < 20; depth++) value = { op: "if", args: [true, value, 0] };
    const parser = new IntelligentUIAuthoring();
    parser.push(wrap({ id: "too_deep", nodes: [{ id: "value", type: "value", props: { label: "下一步", value } }] }));
    parser.finish();
    const candidate = parser.repairCandidates()[0];
    expect(candidate.raw).toContain('"id":"too_deep"');
    expect(candidate.issues[0].expected).toContain("Flatten nested conditions");
  });

  it("keeps validated neighbors while repairing a malformed sibling", () => {
    const value = { id: "summary", type: "value", props: { label: "结果", value: 17 } };
    const damaged = { ...flow, nodes: [value, { ...flow.nodes[0], props: { nodes: [] } }] };
    const parser = new IntelligentUIAuthoring();
    parser.push(wrap(damaged));
    parser.finish();
    const original = parser.snapshot("answer")!;
    const replacement = { ...flow, nodes: [{ ...value, props: { ...value.props, value: 0 } }, ...flow.nodes] };
    expect(applyUIRepair(wrap(replacement), original.groups, parser.repairCandidates(), "answer")?.groups[0].nodes)
      .toEqual([value, ...flow.nodes]);
  });

  it("copies a prior snapshot, preserves stable identifiers, and rejects invalid edits atomically", () => {
    const first = makeSurface("previous", [readUIGroup(flow, [])!]);
    const single = { op: "replace", group: "drift", node: "flow", path: ["nodes", 1, "label"], value: "显示联动数值" };
    const revised = reviseUIGroups({ revise: "previous", edits: [single] }, [first]);
    expect(revised?.[0].nodes[0]).toMatchObject({ id: "flow", props: { nodes: [{ id: "input" }, { id: "output", label: single.value }] } });
    expect(first.groups[0]).toEqual(flow);
    expect(reviseUIGroups({ revise: "previous", edits: [{ ...single, path: ["nodes", 1, "tone"], value: "warning" }] }, [first])).toBeNull();
    expect(reviseUIGroups({ revise: "another-conversation", edits: [single] }, [first])).toBeNull();
    expect(reviseUIGroups({ revise: "previous", edits: [] }, [first])).toEqual(first.groups);
  });

  it("exports initial values, the figure's source and sample size to editable slides", async () => {
    const group = readUIGroup({
      id: "data",
      state: [{ kind: "number", name: "n", initial: 4, min: 1, max: 10, step: 1 }],
      datasets: [{ name: "double", value: { op: "*", args: [{ ref: "n" }, 2] } }],
      nodes: [{ id: "out", type: "table", props: {
        label: "观察结果", source: "cited", attribution: { label: "课堂记录", sampleSize: 12 },
        columns: ["观测值"], rows: [[{ ref: "double" }]],
      } }],
    }, [])!;
    const markdown = materializeIntelligentUI("开头\n\n\x60\x60\x60lumenui\ndata\n\x60\x60\x60\n\n结语", makeSurface("answer", [group]));
    expect(markdown).not.toContain("lumenui");
    expect(markdown).toMatch(/开头[\s\S]*观测值[\s\S]*\| 8 \|[\s\S]*课堂记录 · 样本量 12[\s\S]*结语/u);
    const bytes = await markdownToSlides(markdown, "课堂记录", true);
    expect(bytes.subarray(0, 2).toString()).toBe("PK");
  });
});
