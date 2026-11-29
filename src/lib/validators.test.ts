import { describe, expect, it } from "vitest";
import {
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  sendMessageSchema,
  sendMessageSchemaWithModelPolicy,
  verifyCodeSchema,
  verifySendSchema,
} from "@/lib/validators";

describe("registerSchema", () => {
  it("requires the email verification ticket instead of a registration code", () => {
    expect(
      registerSchema.parse({
        email: "alpha@example.com",
        password: "password123",
        ticket: "challenge-1.rawToken",
      })
    ).toEqual({
      email: "alpha@example.com",
      password: "password123",
      ticket: "challenge-1.rawToken",
    });

    expect(() =>
      registerSchema.parse({
        email: "alpha@example.com",
        password: "password123",
      })
    ).toThrow();
  });

  it("preserves Unicode passwords without normalizing full-width symbols", () => {
    const password = "中文密码，符号！Aa1";

    expect(
      registerSchema.parse({
        email: "unicode@example.com",
        password,
        ticket: "challenge-1.rawToken",
      }).password
    ).toBe(password);
    expect(
      loginSchema.parse({ email: "unicode@example.com", password }).password
    ).toBe(password);
  });
});

describe("verifyCodeSchema", () => {
  it("accepts a six-digit code", () => {
    expect(
      verifyCodeSchema.parse({ email: "a@b.com", code: "123456" })
    ).toEqual({ email: "a@b.com", code: "123456" });
  });

  it("rejects a non-six-digit code", () => {
    expect(() =>
      verifyCodeSchema.parse({ email: "a@b.com", code: "12" })
    ).toThrow();
  });
});

describe("verifySendSchema", () => {
  it("normalizes the email", () => {
    expect(verifySendSchema.parse({ email: "  A@B.com " }).email).toBe("a@b.com");
  });
});

describe("resetPasswordSchema", () => {
  it("requires a ticket and a strong password", () => {
    expect(
      resetPasswordSchema.parse({ ticket: "challenge-1.raw", password: "new-password-123" })
    ).toEqual({ ticket: "challenge-1.raw", password: "new-password-123" });
  });

  it("rejects a short password", () => {
    expect(() =>
      resetPasswordSchema.parse({ ticket: "challenge-1.raw", password: "short" })
    ).toThrow();
  });
});

describe("sendMessageSchema", () => {
  it("accepts low reasoning effort and retains the high default", () => {
    expect(sendMessageSchema.parse({ message: "hello", reasoningEffort: "low" }).reasoningEffort).toBe("low");
    expect(sendMessageSchema.parse({ message: "hello" }).reasoningEffort).toBe("high");
    expect(sendMessageSchema.safeParse({ message: "hello", reasoningEffort: "medium" }).success).toBe(false);
  });

  it("defaults to DeepSeek and only allows the three public models", () => {
    expect(sendMessageSchema.parse({ message: "hello" }).model).toBe("deepseek-flash");
    expect(sendMessageSchemaWithModelPolicy.parse({ message: "hello", model: "qwen3.8-flash" }).model).toBe("qwen3.8-flash");
    expect(sendMessageSchemaWithModelPolicy.parse({ message: "hello", model: "qwen4-max" }).model).toBe("qwen4-max");
    expect(() => sendMessageSchemaWithModelPolicy.parse({ message: "hello", model: "qwen3.8-max" })).toThrow();
    expect(() => sendMessageSchemaWithModelPolicy.parse({ message: "hello", model: "kimi-k3.1-pro" })).toThrow();
  });
  it("defaults project chat requests to thinking mode", () => {
    expect(
      sendMessageSchema.parse({
        message: "总结资料",
        model: "deepseek-flash",
      })
    ).toMatchObject({
      thinkingEnabled: true,
      reasoningEffort: "high",
    });
  });

  it.each(["minimax-m3", "minimax-m3.1"])("rejects explicit selection of %s", (model) => {
    expect(sendMessageSchema.safeParse({ message: "分析图片资料", model }).success).toBe(false);
  });

  it("accepts every user-selectable Qwen model without a rollout flag", () => {
    expect(sendMessageSchema.parse({ message: "分析图片内容", model: "qwen3.8-flash" })).toMatchObject({ model: "qwen3.8-flash" });
    expect(sendMessageSchema.parse({ message: "深入分析课件", model: "qwen4-max" })).toMatchObject({ model: "qwen4-max" });
  });
});
