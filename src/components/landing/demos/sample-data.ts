export const SAMPLE_CHANGE = "lumenlab:sample-change";
export const sampleFile = "三人表决器真值表.csv";
export const resultFile = "三人表决器实验报告.md";
/** 三输入表决器：至少两路为 1 时输出 1。行号从 1 开始，第 4、6、7、8 行输出为 1。 */
export const measurements = [
  { row: 1, a: 0, b: 0, c: 0, f: 0 },
  { row: 2, a: 0, b: 0, c: 1, f: 0 },
  { row: 3, a: 0, b: 1, c: 0, f: 0 },
  { row: 4, a: 0, b: 1, c: 1, f: 1 },
  { row: 5, a: 1, b: 0, c: 0, f: 0 },
  { row: 6, a: 1, b: 0, c: 1, f: 1 },
  { row: 7, a: 1, b: 1, c: 0, f: 1 },
  { row: 8, a: 1, b: 1, c: 1, f: 1 },
];
