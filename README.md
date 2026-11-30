# dsh-agent-minimal

最小形态的 DeepSeek Harness（dsh）agent：命令行聊天 + `web-search` / `web-fetch` 联网工具。

课程：数据爬虫与清洗　整合实验一~四：环境配置、项目骨架、dsh core、web-search 工具接入与 TUI

## 一、环境要求

- Node.js >= 20（自带全局 `fetch`、`readline`、`fs`、`crypto` 等）
- **无第三方运行时依赖**，不需要 `npm install`
- 可对接任意 OpenAI 兼容接口：DeepSeek 官方 / OpenRouter / 阿里云 DashScope

## 二、目录结构

```
dsh-agent/
├── package.json                 # 脚本入口与 Node 版本要求
├── .env.example                 # 配置样例（复制为 .env 填写）
├── .gitignore
├── README.md
├── docs/
│   ├── session/README.md         # session.jsonl 事件格式说明
│   └── screenshots/              # 各实验运行截图（按实验分目录）
│       └── exp4-websearch/       # 实验四：TUI 对话 + web-search / web-fetch 运行截图
└── src/
    ├── core/
    │   ├── config.mjs           # 读取环境变量配置
    │   ├── dotenv.mjs           # 零依赖 .env 加载器
    │   ├── scope.mjs            # 上下文聚合
    │   ├── agent.mjs            # agent 句柄
    │   └── agent-loop.mjs       # 核心循环：请求模型→执行工具→结果回灌
    ├── llm/
    │   └── client.mjs           # OpenAI 兼容 /chat/completions 客户端
    ├── session/
    │   ├── id.mjs               # 会话 UUID 与短目录名
    │   └── session.mjs          # 消息历史 + JSONL 落盘
    ├── tools/
    │   ├── registry.mjs         # 工具注册 / schema 导出 / 统一调度
    │   ├── web-search.mjs       # 联网搜索工具入口（多后端融合）
    │   ├── web-fetch.mjs        # 网页正文抓取
    │   └── search/
    │       ├── backends.mjs      # 后端注册表：多源顺序调用、按 URL 去重、失败兜底、按日期排序
    │       ├── bing.mjs          # Bing 搜索后端
    │       └── so360.mjs         # 360 搜索后端（第二搜索源）
    ├── interaction/
    │   ├── banner.mjs           # 终端 DSH 横幅
    │   └── cli.mjs              # 命令行聊天入口（交互 / headless）
    ├── system-prompt/
    │   └── index.mjs            # 系统提示词
    └── utils/
        ├── http.mjs             # 超时 HTTP GET 封装（no-store，每次联网取最新）
        ├── format.mjs           # 文本清洗 / 截断 / 实体解码
        └── search.mjs           # 日期提取、广告/导航页过滤、本地路径简写
```

## 三、四个实验与代码对照

| 实验 | 要求 | 对应产物 / 代码位置 |
| --- | --- | --- |
| 实验一 环境与系统配置 | Linux 服务器、打通 SSH、配置 vibe coding 相关工具 | 本机 Node.js >= 20 运行环境；见下方「环境要求」；`.env` 接入本地 Agent2API 反代网关 |
| 实验二 项目骨架设计 | VSCode 工程骨架 | `package.json`（脚本入口、Node 版本要求）、`src/` 分层目录、`.gitignore`、`.env.example` |
| 实验三 dsh 最小 core 实现 | 对 harness core 做最简单实现，为爬虫 agent 打基础 | `src/core/`（config、dotenv、scope、agent、agent-loop）、`src/llm/client.mjs`、`src/session/` |
| 实验四 websearch tool 实现并接入 | 实现 web-search / web-fetch，理解 preset 插件管理原理，构建 TUI 并成功回复 | `src/tools/`（registry、web-search、web-fetch）、`src/tools/search/`（backends 注册表 + bing / so360 双后端融合）、`src/interaction/`（banner、cli）、`docs/screenshots/exp4-websearch/` |

## 四、配置接口 Key

复制 `.env.example` 为 `.env`，按所选服务商填写（`.env` 已被 `.gitignore` 忽略，不会上传）：

```bash
cp .env.example .env
```

| 服务商 | DSH_BASE_URL | DSH_MODEL |
| --- | --- | --- |
| DeepSeek 官方 | `https://api.deepseek.com` | `deepseek-chat` |
| OpenRouter | `https://openrouter.ai/api/v1` | `deepseek/deepseek-flash` |
| 阿里云 DashScope | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-max` |

```
DSH_API_KEY=你的密钥
DSH_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
DSH_MODEL=qwen-max
DSH_MAX_TOOL_ROUNDS=6
```

未配置 Key 时程序仍可启动，两个工具也能独立自测；发起真实对话前必须填入可用 Key。

## 五、运行方式

### 1. 交互命令行聊天

```bash
node src/interaction/cli.mjs
# 或
npm start
```

- 直接输入问题回车；
- `/help` 查看命令、`/tools` 列出已注册工具、`/exit` 退出；
- `Ctrl+C` 退出。

### 2. 一次性问答（便于脚本化验证与截图）

```bash
node src/interaction/cli.mjs "岭南师范学院有哪几个校区？"
```

### 3. 工具独立自测（不需要模型 Key）

```bash
# 联网搜索
node src/tools/web-search.mjs "岭南师范学院 校区"

# 抓取网页正文
node src/tools/web-fetch.mjs "https://www.lingnan.edu.cn/"
```

## 六、工作原理

1. `agent-loop` 组装「系统提示词 + 会话历史 + 工具 schema」后请求模型；
2. 模型若返回 `tool_calls`，由 `registry` 按名顺序执行对应工具；
3. 工具结果以 `tool` 角色消息回灌历史，再次请求模型；
4. 循环直到模型给出最终回答，或达到 `DSH_MAX_TOOL_ROUNDS` 轮上限；
5. 每轮用户消息、模型回复、工具结果逐条追加到 `~/.dsh/sessions/<短id>/<uuid>/session.jsonl`。
6. 联网搜索采用多后端融合：`search/backends.mjs` 按顺序调用各后端（Bing → 360 搜索），单家超时或报错自动切换到下一家，跨源按 URL 去重合并，结果中标注来源；新增搜索源只需在后端注册表追加一个实现。
7. 每次请求均 `no-store` 实时联网，不读本地缓存；从结果片段提取发布日期，按日期新到旧排序，过滤广告 / 导航 / 企业查询类无关页；每条结果输出日期、标题、链接、摘要与 `[命中：后端#序号]` 编号。

## 七、上传 GitHub

```bash
git init -b main
git add .
git commit -m "dsh minimal agent: core loop, web-search, web-fetch, CLI"
git remote add origin https://github.com/<你的账号>/<仓库名>.git
git push -u origin main
```

> 注意：`.env`（含密钥）、`node_modules`、`.dsh/` 会话目录均已被忽略，不会推送到远程。

## 八、项目信息

- 姓名：钟晓彤　学号：202408384151　班级：24 大数据 1 班
- 专业：数据科学与大数据技术
