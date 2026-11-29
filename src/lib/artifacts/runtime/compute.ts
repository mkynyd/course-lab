import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { runProcess } from "./process";

const coordinate = z.number().min(-100_000).max(100_000);
const figureSpec = z.object({
  kind: z.enum(["line", "stem"]),
  points: z.array(z.tuple([coordinate, coordinate])).min(2).max(400),
}).strict();
const figuresSchema = z.array(figureSpec).max(12);

const PLOT_PROGRAM = String.raw`
import json
from pathlib import Path

for number, spec in enumerate(json.loads(Path("figures.json").read_text()), 1):
    points = spec["points"]
    low_x, high_x = min(x for x, _ in points), max(x for x, _ in points)
    low_y, high_y = min(0, min(y for _, y in points)), max(0, max(y for _, y in points))
    dx, dy = max(0.001, high_x - low_x), max(0.001, high_y - low_y)

    def point(x, y):
        return f"({8 * (x - low_x) / dx:.5f},{3 * (y - low_y) / dy:.5f})"

    lines = [r"\begin{tikzpicture}", rf"\draw[->] {point(low_x, 0)} -- {point(high_x, 0)} node[right] {{$x$}};",
             r"\draw[->] (0,0) -- (0,3.2) node[above] {$y$};"]
    if spec["kind"] == "line":
        lines.append(r"\draw[thick] " + " -- ".join(point(x, y) for x, y in points) + ";")
    else:
        for x, y in points:
            lines.append(rf"\draw[thick] {point(x, 0)} -- {point(x, y)};")
            lines.append(rf"\fill {point(x, y)} circle[radius=1.3pt];")
    lines.append(r"\end{tikzpicture}")
    Path(f"figure-{number}.tex").write_text("\n".join(lines), encoding="ascii")
`;

export async function buildPlots(input: { figures: unknown; cwd: string; signal?: AbortSignal }) {
  const figures = figuresSchema.parse(input.figures);
  if (figures.length === 0) return [];
  await writeFile(join(input.cwd, "figures.json"), JSON.stringify(figures));
  const result = await runProcess({
    command: "python3", args: ["-I", "-c", PLOT_PROGRAM], cwd: input.cwd,
    signal: input.signal, isolate: true, timeoutMs: 5000,
  });
  if (result.code !== 0) throw new Error("无法根据坐标生成图形");
  return figures.map((_, index) => `figure-${index + 1}.tex`);
}
