# 会话持久化说明

每个终端会话对应一个独立目录，位于 `~/.dsh/sessions/<short16>/<uuid>/`，
其中 `session.jsonl` 逐行记录本轮对话的全部事件，便于恢复与会话审计。

## 目录结构

```text
~/.dsh/
└── sessions/
    └── 8d49fce0f29d17ce/            # UUID 去横线后前 16 位
        └── e3d657c6-4bac-4fc9-.../  # 完整会话 UUID
            └── session.jsonl
```

## session.jsonl 事件格式

每行是一个独立 JSON 对象，`type` 区分事件类型：

### user —— 用户输入

```json
{ "type": "user", "ts": 1732000000000, "text": "蔡徐坤二阶功法是啥" }
```

### assistant —— 模型回复

`message` 为 OpenAI 兼容的 assistant 消息；当模型要求调用工具时，
`tool_calls` 字段保留原始调用批次。

```json
{
  "type": "assistant",
  "ts": 1732000001000,
  "message": { "role": "assistant", "content": null, "tool_calls": [ ... ] }
}
```

### tool —— 工具执行结果

```json
{
  "type": "tool",
  "ts": 1732000001800,
  "toolCallId": "call_xxx",
  "name": "web-search",
  "content": "web-search「...」共 5 条：..."
}
```

## 设计要点

- 历史只追加、不改写；工具结果与 assistant 的 `tool_calls` 一一对应。
- 模型请求时，系统提示词在每次调用前临时前置，不写入持久化历史。
- 没有配置模型接口时，会话仍可正常落盘，便于离线检查记录格式。
