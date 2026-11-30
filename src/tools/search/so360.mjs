import { httpGet, readBodyText } from '../../utils/http.mjs';
import { stripHtml } from '../../utils/format.mjs';
import { extractDate } from '../../utils/search.mjs';

/**
 * 从 360 搜索结果页 HTML 中解析标题 / 链接 / 摘要 / 日期。
 * @param {string} html
 * @param {number} count
 */
function parseSo360(html, count) {
  const blocks = [
    ...html.matchAll(/<li[^>]*class="[^"]*res-list[^"]*"[\s\S]*?<\/li>/g),
  ].map((m) => m[0]);
  const results = [];

  for (const block of blocks) {
    const link = block.match(
      /<h3[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/,
    );
    if (!link) continue;
    const url = link[1];
    const title = stripHtml(link[2]);
    const descMatch =
      block.match(/<p[^>]*class="res-desc"[^>]*>([\s\S]*?)<\/p>/) ||
      block.match(/<p[^>]*>([\s\S]*?)<\/p>/);
    const snippet = descMatch ? stripHtml(descMatch[1]) : '';
    const { dateText, dateTs } = extractDate(snippet || stripHtml(block));
    if (!title || !/^https?:/.test(url)) continue;
    results.push({ title, url, snippet, dateText, dateTs });
    if (results.length >= count) break;
  }

  return results;
}

/**
 * 360 搜索后端（国内可达，作为 Bing 之外的第二搜索源）。
 * @type {{id:string, label:string, search:(query:string,count:number)=>Promise<Array<{title:string,url:string,snippet:string,dateText:string,dateTs:number|null}>>}}
 */
export const so360Backend = {
  id: 'so360',
  label: '360搜索',
  async search(query, count) {
    const url = 'https://www.so.com/s?q=' + encodeURIComponent(query);

    const res = await httpGet(url, { timeoutMs: 15000 });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const html = await readBodyText(res);
    return parseSo360(html, count);
  },
};
