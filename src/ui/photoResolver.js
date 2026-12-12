/**
 * 统一照片路径解析：
 * - 普通静态部署 / Vite dev：返回 `./photos/xxx.jpg`
 * - 单文件分享版 `zoo-gift.html`：优先读取内嵌的 Base64 Data URI（零图片丢失！）
 */
export function resolvePhotoUrl(relativePath) {
  const normalized = relativePath.replace(/^\.?\//, '');
  if (typeof window !== 'undefined' && window.__EMBEDDED_PHOTOS__) {
    if (window.__EMBEDDED_PHOTOS__[normalized]) {
      return window.__EMBEDDED_PHOTOS__[normalized];
    }
  }
  return `./${normalized}`;
}
