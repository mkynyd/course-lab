export type MatrixShape = readonly [rows: number, cols: number];

type MatrixOperation = {
  op: "multiply" | "softmax" | "transpose" | "scale" | "concat";
  args: readonly string[];
  divisor?: number;
};

export function matrixResult(
  { op, args, divisor }: MatrixOperation,
  matrices: ReadonlyMap<string, MatrixShape>,
): MatrixShape | null {
  const operands = args.map((id) => matrices.get(id));
  const [first, second] = operands;
  if (!first || (op !== "scale" && divisor !== undefined)) return null;
  switch (op) {
    case "multiply":
      return operands.length === 2 && second && first[1] === second[0] ? [first[0], second[1]] : null;
    case "concat": {
      if (operands.length < 2 || !operands.every((shape) => shape?.[0] === first[0])) return null;
      return [first[0], operands.reduce((total, shape) => total + (shape?.[1] ?? 0), 0)];
    }
    case "transpose":
      return operands.length === 1 ? [first[1], first[0]] : null;
    case "scale":
      return operands.length === 1 && divisor !== undefined && divisor > 0 ? first : null;
    case "softmax":
      return operands.length === 1 ? first : null;
  }
}
