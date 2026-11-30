/** DSH ASCII 横幅，对齐参考效果图顶部标识。 */
export function renderBanner() {
  const blue = '\x1b[34m';
  const reset = '\x1b[0m';
  const art = [
    'DDDD  SSSS  H  H',
    'D  D  S     HHHH',
    'D  D  SSS   H  H',
    'D  D  S     H  H',
    'DDDD  SSSS  H  H',
  ];
  return art.map((line) => `${blue}${line}${reset}`).join('\n');
}
