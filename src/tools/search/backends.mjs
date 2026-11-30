import { bingBackend } from './bing.mjs';
import { so360Backend } from './so360.mjs';
import { isAdLike } from '../../utils/search.mjs';

/**
 * 搜索后端注册表：按顺序登记可用的搜索引擎后端。
 * 新增搜索源时，只需在这里追加一个后端实现，无需改动工具入口。
 */
export const BACKENDS = [bingBackend, so360Backend];

/**
 * 多后端融合搜索。
 *
 * 策略：按 BACKENDS 顺序逐个调用；单个后端超时 / 报错 / 无结果不会中断，
 * 自动切换到下一家；跨后端按 URL 去重合并，过滤广告 / 导航类无关页；
 * 最终按发布日期新到旧排序（无日期的结果保持原顺序排在后面）。
 *
 * @param {string} query 搜索关键词
 * @param {number} count 期望返回条数
 * @returns {Promise<{results:Array<object>, usedBackends:string[], errors:string[]}>}
 */
export async function searchAll(query, count) {
  const collected = [];
  const seen = new Set();
  const usedBackends = [];
  const errors = [];

  for (const backend of BACKENDS) {
    try {
      const items = await backend.search(query, count);
      if (items && items.length > 0) {
        usedBackends.push(backend.label);
        let rank = 0;
        for (const item of items) {
          if (isAdLike(item)) continue; // 过滤广告 / 导航 / 企业查询页
          if (seen.has(item.url)) continue;
          seen.add(item.url);
          rank += 1;
          collected.push({
            ...item,
            source: backend.label,
            backendId: backend.id,
            rank,
          });
        }
      }
    } catch (err) {
      errors.push(
        `${backend.label}: ${err && err.message ? err.message : String(err)}`,
      );
    }
  }

  // 按日期新到旧：有日期的在前并降序，无日期的保持原顺序排后。
  const dated = collected
    .filter((r) => r.dateTs != null)
    .sort((a, b) => b.dateTs - a.dateTs);
  const undated = collected.filter((r) => r.dateTs == null);
  const results = [...dated, ...undated].slice(0, count);

  return { results, usedBackends, errors };
}
