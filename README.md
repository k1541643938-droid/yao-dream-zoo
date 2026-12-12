# 🐾 Yao 的 3D 专属梦幻动物园（Dream Zoo 3D）

一份充满治愈感与爱意的 **Three.js 3D 互动动物园网页礼物**——融合《动物森友会》× 吉卜力手办童话美学，在正中央 C 位「萌宠秘密花园」中住着 Q 版小园长 **Yao** 与 **5 只 VIP 真实毛孩子**（咪咪、小黑、豆豆、小胆、大胆），并环绕 5 大生态主题园区、30 种野生动物。

## ✨ 快速启动与打包

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发预览（手机同局域网也可访问）
npm run dev

# 3. 打包静态站点到 dist/（一键部署到 Vercel / GitHub Pages）
npm run build

# 4. 生成单文件礼物版 zoo-gift.html（全部 22 张毛孩子照片转 Base64 内嵌，发给别人永不丢图！）
npm run build:gift
```

## 💌 个性化文案与角色配置

- **5 只 VIP 毛孩子配置 & 22 张相册故事**：编辑 [config/vipPets.js](config/vipPets.js)。
- **小园长 Yao 欢迎语与互动台词**：编辑 [config/yao.js](config/yao.js)。
- **写给 Yao 的 5/5 浪漫隐藏彩蛋信件 & 零食文案**：编辑 [config/texts.js](config/texts.js)。
- **6 大园区与 30 种动物生态图鉴**：编辑 [config/zooAnimals.js](config/zooAnimals.js)。
- **真实毛孩子照片素材**：位于 [photos/](photos/) 目录。
