import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, 'models-raw');
const OUT_DIR = path.join(ROOT, 'models');
const TARGET_IDS = ['yao', 'mimi', 'xiaohei', 'doudou', 'xiaodan', 'dadan'];
const TARGET_TRIS = 22000;
const MAX_TRIS = 30000;
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB 硬性上限

function countTriangles(doc) {
  let tris = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const indices = prim.getIndices();
      if (indices) {
        tris += Math.floor(indices.getCount() / 3);
      } else {
        const pos = prim.getAttribute('POSITION');
        if (pos) tris += Math.floor(pos.getCount() / 3);
      }
    }
  }
  return tris;
}

function findRawFile(id) {
  if (!fs.existsSync(RAW_DIR)) return null;
  const entries = fs.readdirSync(RAW_DIR);
  const targetLower = `${id.toLowerCase()}.glb`;
  const match = entries.find((f) => f.toLowerCase() === targetLower);
  return match ? path.join(RAW_DIR, match) : null;
}

function fmtMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function optimizeSingleModel(io, id, rawPath, outPath) {
  const rawBytes = fs.statSync(rawPath).size;
  const doc = await io.read(rawPath);
  const rawTris = countTriangles(doc);

  // 1. 去重、清理无用节点、焊接重复顶点
  await doc.transform(dedup(), prune(), weld());

  // 2. 适度减面至 1.5 万 ~ 3 万三角面（保持盲盒圆润饱满轮廓）
  let curTris = countTriangles(doc);
  if (curTris > MAX_TRIS) {
    const ratio = Math.min(1, TARGET_TRIS / curTris);
    await doc.transform(
      simplify({
        simplifier: MeshoptSimplifier,
        ratio,
        error: 0.0025,
        lockBorder: false,
      })
    );
    curTris = countTriangles(doc);
    // 若高精度局部拓扑导致首轮未降至 3 万面以内，温和放宽容差做二轮收敛
    if (curTris > MAX_TRIS) {
      const ratio2 = Math.min(1, TARGET_TRIS / curTris);
      await doc.transform(
        simplify({
          simplifier: MeshoptSimplifier,
          ratio: ratio2,
          error: 0.01,
          lockBorder: false,
        })
      );
      curTris = countTriangles(doc);
    }
  }

  // 3. 贴图缩放至最大 1024×1024 并转为 WebP 格式
  await doc.transform(
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: [1024, 1024],
      quality: 82,
    })
  );

  // 4. Meshopt 几何压缩（本地解码，零 CDN 依赖）
  await doc.transform(
    meshopt({
      encoder: MeshoptEncoder,
      level: 'medium',
    })
  );

  await io.write(outPath, doc);
  let outBytes = fs.statSync(outPath).size;

  // 若贴图较多导致仍超出 5 MB 护栏，温和降低贴图分辨率与 WebP 质量再次输出
  if (outBytes >= MAX_BYTES) {
    await doc.transform(
      textureCompress({
        encoder: sharp,
        targetFormat: 'webp',
        resize: [768, 768],
        quality: 74,
      })
    );
    await io.write(outPath, doc);
    outBytes = fs.statSync(outPath).size;
  }

  return {
    id,
    rawFile: path.basename(rawPath),
    rawBytes,
    outBytes,
    rawTris,
    outTris: countTriangles(doc),
  };
}

async function main() {
  if (!fs.existsSync(RAW_DIR)) {
    console.error(`❌ 未找到原始模型目录：${RAW_DIR}`);
    process.exit(1);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });

  await Promise.all([
    MeshoptSimplifier.ready,
    MeshoptEncoder.ready,
    MeshoptDecoder.ready,
  ]);

  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      'meshopt.decoder': MeshoptDecoder,
      'meshopt.encoder': MeshoptEncoder,
    });

  console.log('🧸 开始批量瘦身压缩 6 个 3D 盲盒 GLB 模型（WebP 1024 + Meshopt）…\n');

  const results = [];
  let totalRaw = 0;
  let totalOut = 0;

  for (const id of TARGET_IDS) {
    const rawPath = findRawFile(id);
    if (!rawPath) {
      console.warn(`⚠️ 未在 models-raw/ 中找到 ${id}.glb（已跳过）`);
      continue;
    }
    const outPath = path.join(OUT_DIR, `${id}.glb`);
    process.stdout.write(`⏳ 正在处理 ${path.basename(rawPath)} → models/${id}.glb ... `);
    const res = await optimizeSingleModel(io, id, rawPath, outPath);
    results.push(res);
    totalRaw += res.rawBytes;
    totalOut += res.outBytes;
    const pct = ((1 - res.outBytes / res.rawBytes) * 100).toFixed(1);
    const okFlag = res.outBytes < MAX_BYTES ? '✓' : '⚠️ 超5MB';
    console.log(
      `${okFlag} ${fmtMB(res.rawBytes)} → ${fmtMB(res.outBytes)} (-${pct}%) | 面数 ${res.rawTris.toLocaleString()} → ${res.outTris.toLocaleString()}`
    );
  }

  console.log('\n==================== 压缩汇总 ====================');
  console.log(`📦 共成功压缩：${results.length} / ${TARGET_IDS.length} 个模型`);
  console.log(`📉 总体积变化：${fmtMB(totalRaw)} → ${fmtMB(totalOut)} (总计 < 20 MB: ${totalOut < 20 * 1024 * 1024 ? '通过 ✓' : '需关注'})`);
  console.log(`📁 输出目录：${OUT_DIR}`);

  const oversized = results.filter((r) => r.outBytes >= MAX_BYTES);
  if (oversized.length > 0 || results.length < TARGET_IDS.length) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('❌ 模型压缩失败：', err);
  process.exit(1);
});
