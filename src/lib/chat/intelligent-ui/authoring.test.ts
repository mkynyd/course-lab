import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { IntelligentUIAuthoring, permitsIntelligentUI } from "./authoring";
import { makeSurface, readUIGroup, readUISurface } from "./catalog";
import { ChatUIStream } from "./client-state";
import { evaluate } from "./expression";
import { projectFilesForUI } from "./project-data";

const group = {
  id: "inputs",
  state: [{ name: "windowSize", kind: "number", initial: 4, min: 1, max: 10, step: 1 }],
  nodes: [{ id: "s", type: "slider", props: { label: "窗口", bind: "windowSize" } }],
};
const result = {
  id: "result", nodes: [{ id: "r", type: "value", props: { label: "结果", value: { op: "*", args: [{ ref: "windowSize" }, 2] } } }],
};
const open = ":::lumen-ui v1\n";
const close = ":::end-lumen-ui\n";
const groupLine = (x: unknown) => JSON.stringify(x) + "\n";

describe("host intelligence UI contract", () => {
  it("publishes a fully validated group before the model ends at every split point", () => {
    const source = "正文。\n" + open + groupLine(group);
    for (let split = 0; split <= source.length; split++) {
      const parser = new IntelligentUIAuthoring();
      const head = parser.push(source.slice(0, split));
      const tail = parser.push(source.slice(split));
      expect(head.text + tail.text).toBe("正文。\n");
      expect([...head.groups, ...tail.groups].map(({ id }) => id)).toEqual(["inputs"]);
      expect(parser.snapshot("m1")).toBeNull();
      const more = parser.push(groupLine(result) + close);
      expect(more.groups.map(({ id }) => id)).toEqual(["result"]);
      expect(parser.finish().reset).toBe(false);
      expect(parser.snapshot("m1")?.groups.map(({ id }) => id)).toEqual(["inputs", "result"]);
    }
  });

  it("positions valid inline groups between paragraphs at every split point", () => {
    const source = "先给结论。\n\n" + ":::lumen-ui v1 inline\n" +
      groupLine({ id: "invalid", nodes: [] }) + groupLine(group) + close + "\n接着解释。";
    for (let split = 0; split <= source.length; split++) {
      const parser = new IntelligentUIAuthoring();
      const output = parser.push(source.slice(0, split)).text +
        parser.push(source.slice(split)).text + parser.finish().text;
      expect(output).toMatch(/^先给结论。\n+```lumenui\ninputs\n```\n+接着解释。$/);
      expect(parser.snapshot("m1")?.groups.map(({ id }) => id)).toEqual(["inputs"]);
      expect(parser.diagnostics()).toMatchObject({ declaration: true, closed: true, droppedGroups: 1 });
    }
  });

  it("repairs only edge delimiters of inline records and still requires a closed block", () => {
    const inline = ":::lumen-ui v1 inline\n";
    const valid = JSON.stringify(group);
    for (const record of [valid + "}", valid.slice(0, -1)]) {
      const parser = new IntelligentUIAuthoring();
      parser.push(inline + record + "\n" + close);
      parser.finish();
      expect(parser.snapshot("m1")?.groups.map(({ id }) => id)).toEqual(["inputs"]);
      expect(parser.diagnostics()?.repairedDelimiters).toBe(1);
    }

    const truncated = new IntelligentUIAuthoring();
    truncated.push(inline + valid.slice(0, -1) + "\n");
    truncated.finish();
    expect(truncated.snapshot("m1")).toBeNull();
    expect(truncated.diagnostics()?.rejection).toBe("missing_close");

    const malformed = new IntelligentUIAuthoring();
    malformed.push(inline + valid.slice(0, -2) + "}}\n" + close);
    expect(malformed.snapshot("m1")).toBeNull();
    expect(malformed.diagnostics()?.rejection).toBe("mismatched_delimiter");
  });

  it("keeps the closed surface when the model starts a second block", () => {
    const inline = ":::lumen-ui v1 inline\n";
    const source = "结论。\n" + inline + groupLine(group) + close +
      "再解释。\n" + inline + groupLine(result) + close + "总结。";
    for (let split = 0; split <= source.length; split++) {
      const parser = new IntelligentUIAuthoring();
      const updates = [parser.push(source.slice(0, split)), parser.push(source.slice(split)), parser.finish()];
      expect(updates.some((update) => update.reset)).toBe(false);
      expect(updates.map((update) => update.text).join("")).toMatch(
        /^结论。\n+```lumenui\ninputs\n```\n+再解释。\n总结。$/,
      );
      expect(parser.snapshot("m1")?.groups.map(({ id }) => id)).toEqual(["inputs"]);
      expect(parser.diagnostics()?.ignoredBlocks).toBe(1);
    }
  });

  it("keeps the explanation when all inline groups fail", () => {
    const parser = new IntelligentUIAuthoring();
    const output = parser.push("先给结论。\n" + ":::lumen-ui v1 inline\n" +
      groupLine({ id: "bad", nodes: [] }) + close + "接着解释。");
    expect(output.text + parser.finish().text).toBe("先给结论。\n接着解释。");
    expect(parser.snapshot("m1")).toBeNull();
  });

  it("preserves a fenced literal and a standalone marker without a declaration", () => {
    const source = "```text\n" + open + groupLine(group) + close + "```\n" + open + "另一段正文。\n";
    const parser = new IntelligentUIAuthoring();
    let output = "";
    for (const character of source) {
      const value = parser.push(character);
      output += value.text;
      expect(value.groups).toEqual([]);
      expect(value.prepare).toBeUndefined();
    }
    output += parser.finish().text;
    expect(output).toBe(source);
    expect(parser.snapshot("m1")).toBeNull();
  });

  it("signals a first partial group once and skips the hint for a complete group", () => {
    const serialized = groupLine(group);
    const parser = new IntelligentUIAuthoring();
    expect(parser.push("正文\n" + open).prepare).toBeUndefined();
    expect(parser.push(serialized.slice(0, 20))).toEqual({
      text: "", groups: [], reset: false, prepare: true,
    });
    expect(parser.push(serialized.slice(20, 30)).prepare).toBeUndefined();
    expect(parser.push(serialized.slice(30)).groups.map(({ id }) => id)).toEqual(["inputs"]);
    expect(parser.push(groupLine(result).slice(0, 20)).prepare).toBeUndefined();
    expect(new IntelligentUIAuthoring().push(open + serialized).prepare).toBeUndefined();
  });

  it("drops an invalid group but keeps earlier valid groups; a truncated stream still resets", () => {
    const parser = new IntelligentUIAuthoring();
    parser.push("正文\n" + open + groupLine(group));
    const after = parser.push('{"id":"bad",oops}\n' + close + "结论\n");
    expect(after.text).toBe("结论\n");
    expect(after.reset).toBe(false);
    expect(parser.snapshot("m1")?.groups.map(({ id }) => id)).toEqual(["inputs"]);

    const truncated = new IntelligentUIAuthoring();
    const partial = truncated.push("正文\n" + open + groupLine(group) + '{"id":');
    expect(partial.groups).toHaveLength(1);
    expect(truncated.finish()).toEqual({ text: "", groups: [], reset: true });
    expect(truncated.snapshot("m1")).toBeNull();
  });

  it("keeps valid nodes when a sibling is invalid and coerces numeric strings", () => {
    const mixed = {
      id: "mix",
      state: [{ name: "n", kind: "number", initial: "2", min: "1", max: "10", step: "1" }],
      nodes: [
        { id: "ok", type: "slider", props: { label: "N", bind: "n" } },
        { id: "bad", type: "nope", props: {} },
      ],
    };
    const parser = new IntelligentUIAuthoring();
    parser.push(open + groupLine(mixed) + close);
    const snapshot = parser.snapshot("m1");
    expect(snapshot?.groups[0].nodes.map(({ id }) => id)).toEqual(["ok"]);
    expect(snapshot?.groups[0].state?.[0]).toMatchObject({ initial: 2, min: 1, max: 10, step: 1 });
  });

  it("accepts whitespace variations without publishing partial JSON", () => {
    const parser = new IntelligentUIAuthoring();
    expect(parser.push("正文\n" + open + "\n{\n").groups).toEqual([]);
    const body = JSON.stringify(group, null, 2).split("\n").slice(1).join("\n");
    const ready = parser.push(body + "\n");
    expect(ready.groups).toHaveLength(1);
    expect(ready.text).toBe("");
    parser.push(close);
    expect(parser.snapshot("m1")?.groups[0].id).toBe("inputs");
  });

  it("rejects unknown bindings, model style and action injection, duplicate IDs and deep input", () => {
    expect(readUIGroup(result, [])).toBeNull();
    const first = readUIGroup(group, [])!;
    expect(readUIGroup(group, [first])).toBeNull();
    expect(readUIGroup({ id: "untrusted", nodes: [{ id: "evil", type: "button",
      props: { label: "执行", action: { kind: "fetch", url: "https://example.test" } } }] }, [])).toBeNull();
    expect(readUIGroup({ id: "untrusted", nodes: [{ id: "evil", type: "text",
      props: { text: "Y", style: "color:red" } }] }, [])).toBeNull();
    let expr: unknown = 1;
    for (let index = 0; index < 200; index++) expr = { op: "+", args: [1, expr] };
    expect(readUIGroup({ id: "deep", nodes: [{ id: "n", type: "value", props: { label: "结果", value: expr } }] }, [])).toBeNull();
  });

  it("only fills trusted data from a projected current-round result", () => {
    const table = { id: "files", nodes: [{ id: "report", type: "table", props: { source: "project-files" } }] };
    const without = new IntelligentUIAuthoring();
    without.push(open + groupLine(table) + close);
    expect(without.snapshot("m1")).toBeNull();

    const files = projectFilesForUI({ files: [{ name: "owned.csv", sizeKb: 7, status: "parsed", id: "private-id" }] });
    const withData = new IntelligentUIAuthoring(files);
    withData.push(open + groupLine(table) + close);
    expect(withData.snapshot("m1")?.groups[0].nodes[0].props).toMatchObject({ rows: [["owned.csv", 7, "已解析"]] });
    expect(JSON.stringify(withData.snapshot("m1"))).not.toContain("private-id");

    const override = new IntelligentUIAuthoring(files);
    override.push(open + groupLine({ ...table, nodes: [{ ...table.nodes[0], props: { source: "project-files", rows: [["spoof"]] } }] }) + close);
    expect(override.snapshot("m1")).toBeNull();
  });

  it("calculates only supported operations and respects direct text requests", () => {
    expect(evaluate({ op: "at", args: [{ ref: "a" }, 1] }, () => [3, 5])).toBe(5);
    expect(evaluate({ op: "/", args: [4, 0] }, () => undefined)).toBeUndefined();
    expect(evaluate({ op: "if", args: [false, { ref: "invalid" }, 7] }, () => undefined)).toBe(7);
    expect(permitsIntelligentUI("RTT 是什么意思？")).toBe(false);
    expect(permitsIntelligentUI("TCP 的全称是什么")).toBe(false);
    expect(permitsIntelligentUI("RTT 是什么意思？用图举个例子")).toBe(true);
    expect(permitsIntelligentUI("讲讲三次握手和四次挥手")).toBe(true);
    expect(permitsIntelligentUI("比较两个方案，只用 Markdown")).toBe(false);
    expect(permitsIntelligentUI("只用文字描述它")).toBe(false);
    expect(permitsIntelligentUI("比较实验参数，做个可调的界面")).toBe(true);
  });

  it("deduplicates replay and verifies a final digest without refetching matching UI", async () => {
    const client = new ChatUIStream();
    const notify = vi.fn();
    client.subscribe("m1", notify);
    const first = { kind: "append" as const, messageId: "m1", attempt: 1, round: 0,
      revision: 1, from: 0, groups: [JSON.stringify(group)] };
    await client.accept(first);
    await client.accept(first);
    expect(notify).toHaveBeenCalledTimes(1);
    const original = client.get("m1");
    const digest = createHash("sha256").update(JSON.stringify(original)).digest("hex");
    const load = vi.fn();
    await client.commit({ ...first, kind: "commit", digest }, load, () => true);
    expect(load).not.toHaveBeenCalled();
    expect(client.get("m1")).toBe(original);
    client.discard("m1");
    expect(client.get("m1")).toBe(original);
  });

  it("drops an old generation and recovers a missing group from one valid history snapshot", async () => {
    const client = new ChatUIStream();
    const first = { kind: "append" as const, messageId: "m1", attempt: 1, round: 0,
      revision: 1, from: 0, groups: [JSON.stringify(group)] };
    await client.accept(first);
    await client.accept({ kind: "reset", messageId: "m1", attempt: 1, round: 0 });
    await client.accept(first);
    expect(client.get("m1")).toBeUndefined();
    await client.accept({ ...first, attempt: 2, from: 1, revision: 2, groups: [JSON.stringify(result)] });
    expect(client.get("m1")).toBeUndefined();

    const copy = readUISurface(makeSurface("m1", [readUIGroup(group, [])!]))!;
    const digest = createHash("sha256").update(JSON.stringify(copy)).digest("hex");
    const recover = vi.fn(async () => copy);
    await client.commit({ kind: "commit", messageId: "m1", attempt: 2, round: 1, revision: 1, digest }, recover, () => true);
    expect(recover).toHaveBeenCalledOnce();
    expect(client.get("m1")).toEqual(copy);
  });

  it("drops malformed or oversized published groups before updating the preview", () => {
    const client = new ChatUIStream();
    const event = { kind: "append" as const, messageId: "m1", attempt: 1, round: 0, revision: 1, from: 0 };
    client.accept({ ...event, groups: ['{"id":"incomplete"}'] });
    client.accept({ ...event, groups: [JSON.stringify({ ...group, nodes: [{ ...group.nodes[0],
      props: { ...group.nodes[0].props, label: "数".repeat(5000) } }] })] });
    expect(client.get("m1")).toBeUndefined();
    client.accept({ ...event, groups: [JSON.stringify(group)] });
    expect(client.get("m1")?.groups).toEqual([group]);
  });

  it("does not restore a history snapshot from an unsupported catalog version", async () => {
    const client = new ChatUIStream();
    const incompatible = { ...makeSurface("m1", [readUIGroup(group, [])!]), catalogVersion: 2 };
    const digest = createHash("sha256").update(JSON.stringify(incompatible)).digest("hex");
    await client.commit({
      kind: "commit", messageId: "m1", attempt: 1, round: 0, revision: 1, digest,
    }, async () => incompatible, () => true);
    expect(client.get("m1")).toBeUndefined();
  });
});
