/**
 * 按 UTF-16 长度截断文本，但不切断代理对（emoji、扩展 C 区）。
 * 上下文预算以“字符”为单位，若直接 slice 可能留下半个代理对，
 * 下游 JSON/SSE 编码会变成替换符。
 */
export function safeTextPrefix(text: string, maxChars: number): string {
  if (maxChars <= 0) return "";
  if (text.length <= maxChars) return text;
  const end = maxChars;
  const last = text.charCodeAt(end - 1);
  const isHighSurrogate = last >= 0xd800 && last <= 0xdbff;
  return text.slice(0, isHighSurrogate ? end - 1 : end);
}
