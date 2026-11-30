import os from 'node:os';

/**
 * 搜索结果通用工具：日期提取、广告 / 导航页过滤、本地路径简写。
 * 仅使用内置模块，不引入第三方依赖。
 */

/** 广告 / 导航 / 企业查询类站点域名（按后缀匹配）。 */
const AD_DOMAIN_SUFFIXES = [
  'qcc.com', // 企查查
  'tianyancha.com', // 天眼查
  'aiqicha.baidu.com', // 爱企查
  'qixin.com', // 启信宝
  'shuidi.cn', // 水滴信用
  'map.baidu.com', // 百度地图
  'map.baidu.cn',
  'amap.com', // 高德地图
  'ditu.amap.com',
];

/** 标题或摘要命中即视为广告 / 推广内容的关键词。 */
const AD_KEYWORDS = [
  '广告',
  '推广',
  '赞助',
  'API接口',
  '数据接口',
  '查企业',
  '查老板',
  '查风险',
  '查商标',
  '商标注册',
  '注册公司',
  '产品体系',
  '专业版',
  '报价',
  '价格表',
  '收费标准',
  '免费下载',
  '下载安装',
  '安装包',
  '加盟',
  '招商代理',
];

/**
 * 从一段文本中提取发布日期。
 * 支持：2026年11月17日 / 2026-11-27 / 2026/11/27 / 相对时间（X 小时前、昨天等）。
 * @param {string} text
 * @returns {{dateText:string, dateTs:number|null}}
 */
export function extractDate(text) {
  const src = String(text ?? '');
  const now = Date.now();

  // 1. 中文日期：YYYY年M月D日
  const cn = src.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  if (cn) {
    const [, y, m, d] = cn;
    const dateTs = new Date(Number(y), Number(m) - 1, Number(d)).getTime();
    return { dateText: `${y}年${Number(m)}月${Number(d)}日`, dateTs };
  }

  // 2. ISO 日期：YYYY-MM-DD 或 YYYY/M/D
  const iso = src.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    const [, y, m, d] = iso;
    const dateTs = new Date(Number(y), Number(m) - 1, Number(d)).getTime();
    return { dateText: `${y}年${Number(m)}月${Number(d)}日`, dateTs };
  }

  // 3. 相对时间：X 分钟 / 小时 / 天前、昨天、今天
  const rel = src.match(/(\d+)\s*(分钟|小时|天)前/);
  if (rel) {
    const n = Number(rel[1]);
    const unit = rel[2];
    const ms =
      unit === '分钟' ? n * 60_000 : unit === '小时' ? n * 3_600_000 : n * 86_400_000;
    return { dateText: rel[0], dateTs: now - ms };
  }
  if (/昨天/.test(src)) return { dateText: '昨天', dateTs: now - 86_400_000 };
  if (/今天|小时内|分钟内/.test(src)) return { dateText: '今天', dateTs: now };

  return { dateText: '', dateTs: null };
}

/** 取 URL 的主机名（小写），解析失败返回空串。 */
function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * 判断一条结果是否为广告 / 导航 / 企业查询类无关页。
 * @param {{title?:string, url?:string, snippet?:string}} item
 * @returns {boolean}
 */
export function isAdLike({ title = '', url = '', snippet = '' } = {}) {
  const host = hostOf(url);
  if (AD_DOMAIN_SUFFIXES.some((suffix) => host === suffix || host.endsWith('.' + suffix))) {
    return true;
  }
  const text = `${title} ${snippet}`;
  return AD_KEYWORDS.some((kw) => text.includes(kw));
}

/**
 * 把本地绝对路径里的家目录前缀替换为 `~`，避免在终端 / 日志里暴露盘符与用户名。
 * @param {string} p
 * @returns {string}
 */
export function displayHomePath(p) {
  const path = String(p ?? '');
  const home = os.homedir();
  if (!home) return path;
  const norm = path.replace(/\\/g, '/');
  const normHome = home.replace(/\\/g, '/');
  if (norm.toLowerCase().startsWith(normHome.toLowerCase())) {
    return '~' + norm.slice(normHome.length);
  }
  return path;
}
