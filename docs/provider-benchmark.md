# Provider Benchmark（P1 起）

状态：契约与单元基线已建立。2026-11-29 官方 `arkcli models get` 确认三款 Ark 模型支持 Responses，但账号 `pricing.state` 均为 `Unavailable`；Bailian 未做等价账号实测；真实调用待模型服务开通与授权。

## 冻结样本

使用 `_eval/signal-systems-2026/fixtures/` 与 191 份原始 PPT 的固定清单。每次评测记录样本版本、模型绑定、价格版本和请求参数，不随模型更新混用结果。

## 必测任务

- 普通对话
- 数学与代码推理
- 单轮与多轮 Tool Calling
- 多步骤任务规划
- Structured Output / JSON Schema
- 长上下文阅读与引用定位
- 文档对象理解（公式、波形、框图、表格、扫描件、版式）
- 长文档分段写作
- 独立验证与局部修复
- 上下文缓存命中

## 记录字段

任务成功率、内容正确率、工具调用正确率、JSON Schema 通过率、空输出率、截断率、reasoning Token、输入/输出 Token、缓存命中率、TTFT、总耗时、重试率、Cost per Successful Task。

结果必须标记为 `实测`、`估算`、`官方规格`、`未验证` 或 `不可用`。厂商宣传页只能进入 `官方规格`。

## 亲和性与恢复用例

1. 同一 Agent Loop 跨越峰谷时段，不切换 Provider/Model/Endpoint/协议/服务等级。
2. 新 TaskNode 可以重新评估经济性。
3. 子 Agent 使用不同模型时，主控 Agent 绑定不变。
4. 自动模式下 Provider 故障只在安全边界恢复。
5. 手动模式不得静默替换用户指定逻辑模型。
6. `previous_response_id` 不跨 Provider 或不兼容模型传递。
7. 恢复不重复执行已成功的副作用工具。
8. 并发子任务不能绕过预算闸门。
9. 调用费用可追溯到 TaskNode 与价格版本。

## 当前已知问题复现项

- 旧 DeepSeek reasoning 占满输出预算；已修固定 8,192 默认，仍需真实截断样本验证。
- Markdown fence 导致 JSON 解析失败；由 Structured Output 校验与错误分类覆盖。
- Qwen 视觉调用耗时过长；等待对象级视觉回退接入后按页测量。

## 运行

```bash
npx vitest run src/lib/models/models.test.ts \
  src/lib/agent/providers/responses/serialize.test.ts \
  src/app/api/chat/route.test.ts \
  src/lib/agent/executions/durable-agent-runtime.test.ts
```

真实 Provider 契约测试必须由服务端凭证环境执行，不把 Key 写入仓库、日志或 Workspace。
