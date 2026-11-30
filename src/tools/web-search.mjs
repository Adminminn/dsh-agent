import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { searchAll } from './search/backends.mjs';
import { truncate, escapeLine } from '../utils/format.mjs';

const NAME = 'web-search';

/** 工具实际执行逻辑。 */
async function handler(args) {
  const query = String(args.query ?? '').trim();
  if (!query) {
    return JSON.stringify({ error: 'web-search 缺少 query 参数' });
  }
  const count = Math.min(Math.max(Number(args.count) || 5, 1), 10);

  const { results, usedBackends, errors } = await searchAll(query, count);

  if (results.length === 0) {
    const detail = errors.length ? `；后端错误：${errors.join('，')}` : '';
    return `未检索到与「${query}」相关的结果，可尝试更换关键词。${detail}`;
  }

  const lines = results.map((r, i) => {
    const datePrefix = r.dateText ? `[${r.dateText}] ` : '';
    const head = `${i + 1}. ${datePrefix}${escapeLine(r.title)}${r.source ? ` [${r.source}]` : ''}`;
    const link = `   ${r.url}`;
    const snippet = r.snippet ? `   ${truncate(r.snippet, 300)}` : '';
    const hit = `   [命中：${r.backendId || r.source}#${r.rank ?? i + 1}]`;
    return [head, link, snippet, hit].filter(Boolean).join('\n');
  });

  const sourceTag = usedBackends.length ? `（来源：${usedBackends.join('、')}）` : '';
  return [
    `web-search「${query}」共 ${results.length} 条${sourceTag}：`,
    ...lines,
  ].join('\n');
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
