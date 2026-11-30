// 文本与 HTML 处理的小工具函数。

/** 耗时格式化为毫秒整数字符串。 */
export function formatMs(ms) {
  return `${Math.max(0, Math.round(ms))} ms`;
}

/** 截断文本并保留省略号。 */
export function truncate(text, max = 600) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max).trimEnd() + '…';
}

const HTML_ENTITIES = {
  '&nbsp;': ' ',
  '&ensp;': ' ',
  '&emsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&hellip;': '…',
  '&mdash;': '—',
  '&ndash;': '–',
};

function decodeEntities(text) {
  let out = text;
  for (const [entity, char] of Object.entries(HTML_ENTITIES)) {
    out = out.split(entity).join(char);
  }
  // 数字实体，如 &#x2014; / &#8212;
  out = out.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
    String.fromCodePoint(parseInt(hex, 16)),
  );
  out = out.replace(/&#(\d+);/g, (_, dec) =>
    String.fromCodePoint(parseInt(dec, 10)),
  );
  return out;
}

/**
 * 把 HTML 粗转为纯文本：去掉 script/style/标签，解码实体，压缩空白。
 * 仅用于工具返回给模型的摘要，不追求完整排版。
 * @param {string} html
 * @returns {string}
 */
export function stripHtml(html) {
  let text = String(html ?? '');
  text = text.replace(/<script[\s\S]*?<\/script>/gi, ' ');
  text = text.replace(/<style[\s\S]*?<\/style>/gi, ' ');
  text = text.replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
  text = text.replace(/<[^>]+>/g, ' ');
  text = decodeEntities(text);
  text = text.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n');
  return text.trim();
}

/** 简单转义 JSON 字符串里的特殊字符（日志展示用）。 */
export function escapeLine(text) {
  return String(text ?? '').replace(/\r?\n/g, ' ').trim();
}
