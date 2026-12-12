import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * 一键单文件礼物打包脚本：
 * 1. 使用 Vite 以 IIFE 格式打包所有 JS / Three.js / CSS（兼容 file:// 直接双击与微信/手机浏览器）
 * 2. 自动扫描 `photos/` 下全部照片，转为 Base64 Data URI 内嵌到 `window.__EMBEDDED_PHOTOS__`
 * 3. 输出零外部依赖的单文件分享版 `zoo-gift.html`
 */

const rootDir = process.cwd();
const tmpDir = path.join(rootDir, 'dist-gift-tmp');
const photosDir = path.join(rootDir, 'photos');
const outHtmlPath = path.join(rootDir, 'zoo-gift.html');

const MIME_MAP = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

console.log('🐾 [1/3] 正在以单文件兼容模式编译 Three.js 与前端资源…');
execSync('npx vite build', {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env, GIFT_SINGLEFILE: '1' },
});

console.log('📷 [2/3] 正在将 photos/ 下所有真实照片编码为 Base64 内嵌数据…');
const embeddedPhotos = {};
if (fs.existsSync(photosDir)) {
  const files = fs.readdirSync(photosDir).sort();
  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const mime = MIME_MAP[ext];
    if (!mime) continue;
    const full = path.join(photosDir, file);
    if (!fs.statSync(full).isFile()) continue;
    const b64 = fs.readFileSync(full).toString('base64');
    embeddedPhotos[`photos/${file}`] = `data:${mime};base64,${b64}`;
    console.log(`   ✓ 内嵌 ${file} (${(b64.length / 1024).toFixed(1)} KB Base64)`);
  }
}

console.log('🎁 [3/3] 正在组装零依赖单文件版 zoo-gift.html…');
const jsPath = path.join(tmpDir, 'bundle.js');
const cssFiles = fs
  .readdirSync(tmpDir)
  .filter((f) => f.endsWith('.css'));

const jsCode = fs.readFileSync(jsPath, 'utf-8').replace(/<\/script/gi, '<\\/script');
const cssCode = cssFiles
  .map((f) => fs.readFileSync(path.join(tmpDir, f), 'utf-8'))
  .join('\n')
  .replace(/<\/style/gi, '<\\/style');

let html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
html = html.replace(
  /<script\s+type="module"\s+src="\/src\/main\.js"\s*><\/script>/i,
  ''
);

const styleBlock = `<style>\n${cssCode}\n</style>`;
const photosJson = JSON.stringify(embeddedPhotos).replace(/<\/script/gi, '<\\/script');
const scriptBlock = [
  `<script>window.__EMBEDDED_PHOTOS__ = ${photosJson};</script>`,
  `<script>\n${jsCode}\n</script>`,
].join('\n');

html = html.replace('</head>', () => `${styleBlock}\n</head>`);
html = html.replace('</body>', () => `${scriptBlock}\n</body>`);

fs.writeFileSync(outHtmlPath, html, 'utf-8');
fs.rmSync(tmpDir, { recursive: true, force: true });

const totalMb = (fs.statSync(outHtmlPath).size / (1024 * 1024)).toFixed(2);
console.log(`\n✨ 打包完成！单文件分享版已生成：${outHtmlPath}`);
console.log(`   📦 文件总大小：${totalMb} MB · 共内嵌 ${Object.keys(embeddedPhotos).length} 张真实照片`);
console.log('   💌 可直接发送给女友或好友，手机/电脑浏览器双击即可完整离线运行！');
