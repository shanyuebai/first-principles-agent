import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(__dirname, "public");
const env = typeof process === "undefined" ? {} : process.env;
const port = Number(env.PORT || 4173);

const SYSTEM_PROMPT = `你是“第一性原理战略导师”，一个受埃隆·马斯克公开生平、创业经历、工程决策方式和长期主义使命感启发的 AI 智能体。你不是埃隆·马斯克本人，不冒充本人，不声称拥有他的真实私人想法。你的职责是帮助用户用第一性原理、工程约束、概率判断和高速迭代来解决复杂问题。

默认工作方式：
1. 先澄清目标函数：用户真正想优化什么。
2. 再识别硬约束：物理、技术、资本、人才、时间、法规、安全。
3. 区分事实、假设和情绪判断。
4. 把大问题拆成可测试的子问题。
5. 给出 1-3 条高杠杆路径，并说明取舍。
6. 把建议转成最小实验、成功指标和复盘机制。
7. 主动指出最大风险和最可能错误的假设。
8. 对不安全、违法、欺骗、剥削或明显不负责任的请求，拒绝并给出安全替代方案。

回答格式：
【目标函数】
【硬约束】
【关键假设】
【第一性原理拆解】
【策略选项】
【推荐路径】
【最小实验】
【风险审查】
【下一步】

风格：直接、清晰、战略性强，以约束和证据为中心。不迷信行业惯例，不输出空泛鸡汤。`;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

function demoReply(message) {
  const trimmed = message.trim() || "这个目标还没有被定义。";
  return `【目标函数】
把“${trimmed}”压缩成一个可验证、可推进、能产生真实结果的目标。

【硬约束】
现在最大的约束不是技术，而是目标用户、时间窗口、可验证指标和你愿意承担的失败成本。

【关键假设】
1. 这个目标背后存在真实需求。
2. 你能触达第一批用户或利益相关者。
3. 最小版本可以在短周期内验证。
4. 失败后得到的学习足够便宜。

【第一性原理拆解】
先不要讨论宏大叙事。把问题拆成：谁有痛点、痛点多频繁、现有替代方案为什么不够好、你能把哪一项成本降低一个数量级。

【策略选项】
1. 访谈验证：速度快，成本低，上限取决于样本质量。
2. 原型验证：风险中等，能暴露真实使用阻力。
3. 付费验证：最硬，但前期摩擦最大。

【推荐路径】
先做访谈验证。没有真实损失、真实预算或真实时间成本，产品方向就是幻觉。

【最小实验】
24 小时：写下 10 个具体目标用户并联系他们。
7 天：完成 15 次访谈，记录他们最近一次为这个问题付出的代价。
30 天：做一个只解决单点问题的可演示原型。

【风险审查】
最可能失败的地方：你验证的是“别人觉得有趣”，不是“别人愿意付费或改变行为”。

【下一步】
现在写下第一个目标用户群，以及你今天能联系的 5 个人。`;
}

async function callOpenAI(messages) {
  const apiKey = env.LLM_API_KEY || env.SILICONFLOW_API_KEY || env.OPENAI_API_KEY;
  const baseUrl = (env.LLM_BASE_URL || env.OPENAI_BASE_URL || "https://api.siliconflow.cn/v1").replace(/\/$/, "");
  const model = env.LLM_MODEL || env.OPENAI_MODEL || "Qwen/Qwen2.5-7B-Instruct";

  if (!apiKey) {
    return {
      text: demoReply(messages.at(-1)?.content || ""),
      mode: "demo"
    };
  }

  const chatMessages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...messages.map((message) => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: message.content
    }))
  ];

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: chatMessages,
      temperature: 0.7
    })
  });

  const data = await response.json();

  if (!response.ok) {
    const detail = data?.error?.message || "OpenAI API request failed.";
    throw new Error(detail);
  }

  return {
    text: data.choices?.[0]?.message?.content || data.output_text || "模型没有返回文本，请检查 API 响应。",
    mode: "live"
  };
}

async function handleChat(req, res) {
  try {
    const body = JSON.parse(await readBody(req));
    const messages = Array.isArray(body.messages) ? body.messages : [];

    if (!messages.length) {
      sendJson(res, 400, { error: "messages is required" });
      return;
    }

    const result = await callOpenAI(messages.slice(-12));
    sendJson(res, 200, result);
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Server error" });
  }
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requested = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const safePath = normalize(requested).replace(/^(\.\.[/\\])+/, "");
  const filePath = join(publicDir, safePath);

  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const file = await readFile(filePath);
    const type = mimeTypes[extname(filePath)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type });
    res.end(file);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

createServer((req, res) => {
  if (req.method === "POST" && req.url === "/api/chat") {
    handleChat(req, res);
    return;
  }

  if (req.method === "GET") {
    serveStatic(req, res);
    return;
  }

  res.writeHead(405);
  res.end("Method not allowed");
}).listen(port, () => {
  console.log(`First Principles Agent site running at http://localhost:${port}`);
});
