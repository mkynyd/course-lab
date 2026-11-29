import { describe, expect, it } from "vitest";
import { extractFlatPresentationMath } from "./legacy";

describe("legacy presentation MathML", () => {
  it("reads LibreOffice's default MathML namespace and keeps each slide coordinate", () => {
    const formulas = extractFlatPresentationMath([
      '<draw:page draw:name="one"></draw:page>',
      '<draw:page draw:name="two"><draw:object><math xmlns="http://www.w3.org/1998/Math/MathML">',
      '<semantics><mi>x</mi><annotation encoding="StarMath 5.0">x &lt; 1</annotation></semantics>',
      "</math></draw:object></draw:page>",
    ].join(""));
    expect(formulas).toHaveLength(1);
    expect(formulas[0]).toMatchObject({ type: "formula", source: "mathml", pageNumber: 2, content: "x < 1" });
    expect(formulas[0].mathml).toContain("<mi>x</mi>");
  });
});
