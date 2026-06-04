# 第一性原理战略导师网站

这是一个可公开部署的聊天网站 MVP。用户打开网页后，可以直接和“第一性原理战略导师”对话。

## 本地运行

```powershell
node server.mjs
```

然后打开：

```text
http://localhost:4173
```

## 接入真实模型：国内 OpenAI-compatible API

如果没有配置 `LLM_API_KEY`，网站会使用演示回复，方便先看效果。

推荐先用硅基流动等国内平台，它们支持 OpenAI-compatible 的 Chat Completions API。免费模型和免费额度会变化，请以平台控制台显示为准。

```powershell
$env:LLM_BASE_URL="https://api.siliconflow.cn/v1"
$env:LLM_MODEL="Qwen/Qwen2.5-7B-Instruct"
$env:LLM_API_KEY="你的国内模型 API Key"
node server.mjs
```

也可以接 DeepSeek：

```powershell
$env:LLM_BASE_URL="https://api.deepseek.com/v1"
$env:LLM_MODEL="deepseek-v4-flash"
$env:LLM_API_KEY="你的 DeepSeek API Key"
node server.mjs
```

不要把 API Key 写进前端代码或公开仓库。生产环境请在服务器、Vercel、Render、Railway 等平台的环境变量里配置。

## 部署建议

- Render / Railway：部署整个目录，启动命令使用 `node server.mjs`。
- 服务器：把目录上传后，设置 `OPENAI_API_KEY`，再用进程管理器运行 `node server.mjs`。
- 对外开放前建议增加：访问限流、日志、用量上限、隐私说明和滥用防护。
