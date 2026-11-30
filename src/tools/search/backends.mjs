import { bingBackend } from './bing.mjs';
import { so360Backend } from './so360.mjs';

/**
 * 搜索后端注册表：按顺序登记可用的搜索引擎后端。
 * 新增搜索源时，只需在这里追加一个后端实现，无需改动工具入口。
 */
export const BACKENDS = [bingBackend, so360Backend];

/**
 * 多后端融合搜索。
 *
 * 策略：按 BACKENDS 顺序逐个调用；单个后端超时 / 报错 / 无结果不会中断，
 * 自动切换到下一家；跨后端按 URL 去重合并，首选结果不足时由后续后端补齐。
 *
 * @param {string} query 搜索关键词
 * @param {number} count 期望返回条数
 * @returns {Promise<{results:Array<{title:string,url:string,snippet:string,source:string}>, usedBackends:string[], errors:string[]}>}
 */
export async function searchAll(query, count) {
  const results = [];
  const seen = new Set();
  const usedBackends = [];
  const errors = [];

  for (const backend of BACKENDS) {
    if (results.length >= count) break;
    try {
      const items = await backend.search(query, count);
      if (items && items.length > 0) {
        usedBackends.push(backend.label);
        for (const item of items) {
          if (seen.has(item.url)) continue;
          seen.add(item.url);
          results.push({ ...item, source: backend.label });
          if (results.length >= count) break;
        }
      }
    } catch (err) {
      errors.push(
        `${backend.label}: ${err && err.message ? err.message : String(err)}`,
      );
    }
  }

  return { results, usedBackends, errors };
}
