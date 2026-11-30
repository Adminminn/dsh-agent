import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { httpGet, readBodyText } from '../utils/http.mjs';
import { stripHtml, truncate } from '../utils/format.mjs';

const NAME = 'web-fetch';

/** 工具实际执行逻辑：抓取指定网页并抽取正文纯文本。 */
async function handler(args) {
  const url = String(args.url ?? '').trim();
  if (!url) {
    return JSON.stringify({ error: 'web-fetch 缺少 url 参数' });
  }
  if (!/^https?:\/\//i.test(url)) {
    return JSON.stringify({ error: 'url 必须以 http:// 或 https:// 开头' });
  }
  const maxChars = Math.min(Math.max(Number(args.max_chars) || 4000, 500), 12000);

  const res = await httpGet(url, { timeoutMs: 20000 });
  if (!res.ok) {
    return JSON.stringify({ error: `抓取失败，HTTP ${res.status}：${url}` });
  }
  const raw = await readBodyText(res);

  const titleMatch = raw.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripHtml(titleMatch[1]) : '';
  const body = stripHtml(raw);

  if (!body) {
    return JSON.stringify({ error: '未能从该页面抽取到正文文本' });
  }

  return [
    `网页：${url}`,
    title ? `标题：${title}` : '',
    `正文（节选，上限 ${maxChars} 字）：`,
    truncate(body, maxChars),
  ]
    .filter(Boolean)
    .join('\n');
}

export const webFetchTool = {
  name: NAME,
  description:
    '抓取指定 URL 的网页内容并转为纯文本。当 web-search 返回的摘要不足以回答问题、需要阅读某条结果原文，或用户直接给出网页链接时调用。',
  parameters: {
    type: 'object',
    properties: {
      url: {
        type: 'string',
        description: '要抓取的完整网页地址，需以 http:// 或 https:// 开头。',
      },
      max_chars: {
        type: 'number',
        description: '正文返回的最大字符数，默认 4000，范围 500-12000。',
      },
    },
    required: ['url'],
  },
  handler,
};

// 命令行独立自测：node src/tools/web-fetch.mjs <url>
const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const url = process.argv.slice(2).join(' ');
  if (!url) {
    console.log('用法: node src/tools/web-fetch.mjs <url>');
    process.exit(1);
  }
  const out = await handler({ url });
  console.log(out);
}
