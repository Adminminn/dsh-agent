import { httpGet, readBodyText } from '../../utils/http.mjs';
import { stripHtml } from '../../utils/format.mjs';
import { extractDate } from '../../utils/search.mjs';

/**
 * 从 Bing 结果页 HTML 中解析标题 / 链接 / 摘要 / 日期。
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

    const snippetMatch =
      block.match(/<p[^>]*class="b_lineclamp[^"]*"[^>]*>([\s\S]*?)<\/p>/) ||
      block.match(/<p[^>]*>([\s\S]*?)<\/p>/);
    const snippet = snippetMatch ? stripHtml(snippetMatch[1]) : '';

    const { dateText, dateTs } = extractDate(snippet || stripHtml(block));
    if (!title) continue;
    results.push({ title, url, snippet, dateText, dateTs });
    if (results.length >= count) break;
  }

  // 兜底：b_algo 结构缺失时，直接抽取所有 h2 链接。
  if (results.length === 0) {
    for (const link of html.matchAll(
      /<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g,
    )) {
      const title = stripHtml(link[2]);
      const { dateText, dateTs } = extractDate(title);
      results.push({ title, url: link[1], snippet: '', dateText, dateTs });
      if (results.length >= count) break;
    }
  }
  return results;
}

/**
 * Bing 搜索后端。
 * @type {{id:string, label:string, search:(query:string,count:number)=>Promise<Array<{title:string,url:string,snippet:string,dateText:string,dateTs:number|null}>>}}
 */
export const bingBackend = {
  id: 'bing',
  label: 'Bing',
  async search(query, count) {
    const url =
      'https://www.bing.com/search?q=' +
      encodeURIComponent(query) +
      `&count=${count + 3}&setlang=zh-CN&setmkt=zh-CN`;

    const res = await httpGet(url, { timeoutMs: 15000 });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const html = await readBodyText(res);
    return parseBing(html, count);
  },
};
