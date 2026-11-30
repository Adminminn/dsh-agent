// 基础 HTTP 封装：统一超时、UA，返回 Response。
// 仅使用 Node 20+ 内置 fetch，不引入第三方依赖。

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/124.0 Safari/537.36 dsh-minimal/0.1';

/**
 * 发起 GET 请求。
 * @param {string} url
 * @param {{timeoutMs?:number, headers?:Record<string,string>}} [options]
 * @returns {Promise<Response>}
 */
export async function httpGet(url, { timeoutMs = 15000, headers = {} } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': DEFAULT_UA,
        'Accept-Language': 'zh-CN,zh;q=0.9',
        Pragma: 'no-cache',
        ...headers,
      },
      // 不读本地/中间层缓存，每次都联网取最新内容。
      cache: 'no-store',
      signal: controller.signal,
      redirect: 'follow',
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 读取响应文本，统一处理编码缺失的情况。
 * @param {Response} response
 * @returns {Promise<string>}
 */
export async function readBodyText(response) {
  const buffer = await response.arrayBuffer();
  const decoder = new TextDecoder('utf-8');
  return decoder.decode(buffer);
}
