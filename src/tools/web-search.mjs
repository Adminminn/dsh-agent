import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { httpGet, readBodyText } from '../utils/http.mjs';
import { stripHtml, truncate, escapeLine } from '../utils/format.mjs';

const NAME = 'web-search';

/**
 * 从 Bing 结果页 HTML 中解析标题 / 链接 / 摘要。
 * @param {string} html
 * @param {number} count
 */
function parseBing(html, count) {
  const blocks = [...html.matchAll(/<li class="b_algo"[\s\S]*?<\/li>/g)].map(
    (m) => m[0],
  );
  const results = [];

  for (const block of blocks) {
    const link = block.match(
      /<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/,
    );
    if (!link) continue;
    const url = link[1];
    const title = stripHtml(link[2]);
    const snippetMatch = block.match(/<p[^>]*>([\s\S]*?)<\/p>/);
    const snippet = snippetMatch ? stripHtml(snippetMatch[1]) : '';
    if (!title) continue;
    results.push({ title, url, snippet });
    if (results.length >= count) break;
  }

  // 兜底：b_algo 结构缺失时，直接抽取所有 h2 链接。
  if (results.length === 0) {
    for (const link of html.matchAll(
      /<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g,
    )) {
      results.push({
        title: stripHtml(link[2]),
        url: link[1],
        snippet: '',
      });
      if (results.length >= count) break;
    }
  }
  return results;
}

/** 工具实际执行逻辑。 */
async function handler(args) {
  const query = String(args.query ?? '').trim();
  if (!query) {
    return JSON.stringify({ error: 'web-search 缺少 query 参数' });
  }
  const count = Math.min(Math.max(Number(args.count) || 5, 1), 10);

  const url =
    'https://www.bing.com/search?q=' +
    encodeURIComponent(query) +
    `&count=${count + 3}&setlang=zh-CN`;

  const res = await httpGet(url, { timeoutMs: 15000 });
  if (!res.ok) {
    return JSON.stringify({ error: `搜索请求失败，HTTP ${res.status}` });
  }
  const html = await readBodyText(res);
  const results = parseBing(html, count);

  if (results.length === 0) {
    return `未检索到与「${query}」相关的结果，可尝试更换关键词。`;
  }

  const lines = results.map((r, i) => {
    const head = `${i + 1}. ${escapeLine(r.title)}`;
    const link = `   ${r.url}`;
    const snippet = r.snippet ? `   ${truncate(r.snippet, 300)}` : '';
    return [head, link, snippet].filter(Boolean).join('\n');
  });
  return [`web-search「${query}」共 ${results.length} 条：`, ...lines].join(
    '\n',
  );
}

export const webSearchTool = {
  name: NAME,
  description:
    '联网搜索公开网页信息。当问题涉及最新资讯、事实核查、人物/事件/概念解释，或模型自身知识可能过时、不确定时调用。输入搜索关键词，返回标题、链接与摘要列表。',
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: '搜索关键词，可包含同义词或拆词，便于命中不同来源。',
      },
      count: {
        type: 'number',
        description: '返回结果条数，默认 5，范围 1-10。',
      },
    },
    required: ['query'],
  },
  handler,
};

// 命令行独立自测：node src/tools/web-search.mjs 关键词
const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const query = process.argv.slice(2).join(' ');
  if (!query) {
    console.log('用法: node src/tools/web-search.mjs <关键词>');
    process.exit(1);
  }
  const out = await handler({ query });
  console.log(out);
}
