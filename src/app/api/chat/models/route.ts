import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  DEFAULT_CHAT_MODEL,
  availableChatModels,
} from "@/lib/chat/model-catalog";
import { getProviderApiKey } from "@/lib/data/provider-access";

/** 用户选择器只暴露三个百炼模型；Kimi 等内部模型永不出现在响应中。 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  let models = availableChatModels();
  const unavailableReasons: Record<string, string> = {};
  if (!process.env.BAILIAN_WORKSPACE_ID?.trim()) {
    models = [];
    for (const model of availableChatModels()) {
      unavailableReasons[model] = "百炼业务空间未配置，请联系管理员";
    }
  } else {
    try {
      await getProviderApiKey(session.user.id, "bailian");
    } catch {
      models = [];
      for (const model of availableChatModels()) {
        unavailableReasons[model] = "当前账户没有可用的百炼聊天凭证，请联系管理员";
      }
    }
  }
  const defaultModel = models.includes(DEFAULT_CHAT_MODEL)
    ? DEFAULT_CHAT_MODEL
    : models[0] ?? DEFAULT_CHAT_MODEL;
  return NextResponse.json(
    { models, defaultModel, unavailableReasons },
    { headers: { "Cache-Control": "no-store" } }
  );
}
