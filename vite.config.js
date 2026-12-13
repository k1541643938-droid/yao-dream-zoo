import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Custom lightweight plugin so `<root>/photos/*` and `<root>/models/*` are served directly in dev
 * and copied to `dist/photos/*` & `dist/models/*` in normal static builds (Vercel / Cloudflare Pages / GitHub Pages).
 */
function serveAndCopyStaticAssetsPlugin() {
  const photosDir = path.resolve(process.cwd(), 'photos');
  const modelsDir = path.resolve(process.cwd(), 'models');
  const mimeTypes = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
  };

  const makeStaticMiddleware = (baseDir) => (req, res, next) => {
    const cleanPath = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
    const filePath = path.join(baseDir, cleanPath);
    if (!filePath.startsWith(baseDir) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      return next();
    }
    const ext = path.extname(filePath).toLowerCase();
    res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    fs.createReadStream(filePath).pipe(res);
  };

  const copyDirFiles = (srcDir, outDir, filterFn = null) => {
    if (!fs.existsSync(srcDir)) return;
    fs.mkdirSync(outDir, { recursive: true });
    for (const file of fs.readdirSync(srcDir)) {
      const src = path.join(srcDir, file);
      if (fs.statSync(src).isFile() && (!filterFn || filterFn(file))) {
        fs.copyFileSync(src, path.join(outDir, file));
      }
    }
  };

  return {
    name: 'serve-and-copy-static-assets',
    configureServer(server) {
      server.middlewares.use('/photos', makeStaticMiddleware(photosDir));
      server.middlewares.use('/models', makeStaticMiddleware(modelsDir));
    },
    closeBundle() {
      if (process.env.GIFT_SINGLEFILE === '1') return;
      copyDirFiles(photosDir, path.resolve(process.cwd(), 'dist', 'photos'));
      copyDirFiles(modelsDir, path.resolve(process.cwd(), 'dist', 'models'), (f) =>
        f.toLowerCase().endsWith('.glb')
      );
    },
  };
}

export default defineConfig(() => {
  const isGiftSingleFile = process.env.GIFT_SINGLEFILE === '1';

  return {
    base: './',
    publicDir: false,
    // Use the equivalent modular entry so Rollup can cache the shader library separately.
    resolve: { alias: [{ find: /^three$/, replacement: path.resolve('node_modules/three/src/Three.js') }] },
    plugins: [serveAndCopyStaticAssetsPlugin()],
    build: {
      outDir: isGiftSingleFile ? 'dist-gift-tmp' : 'dist',
      emptyOutDir: true,
      target: 'es2020',
      assetsInlineLimit: 100000000,
      cssCodeSplit: false,
      rollupOptions: isGiftSingleFile
        ? {
            output: {
              format: 'iife',
              name: 'DreamZoo3D',
              inlineDynamicImports: true,
              entryFileNames: 'bundle.js',
              assetFileNames: 'bundle.[ext]',
            },
          }
        : {
            output: {
              manualChunks(id) {
                if (id.includes('/three/src/renderers/shaders/ShaderChunk/')) return 'shaders';
                if (id.includes('/three/src/')) return 'three';
              },
            },
          },
    },
    server: {
      host: true,
      port: 5173,
    },
  };
});
