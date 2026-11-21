/**
 * Asset pipeline (L54 §3): source glb (L35) → gltf-transform (dedup, prune, weld, quantize,
 * meshopt, palette texture to lossless WebP, resize ≤ 1024 px) → Khronos glTF validator (0
 * errors, 0 warnings) → USDZ for Quick Look (usdz.ts) → xr-asset.v1 JSON with measured stats.
 *
 *   node scripts/assets/build.ts           write apps/site/public/assets/* and the content JSON
 *   node scripts/assets/build.ts --check   rebuild in memory; fail if any committed file differs
 *                                          or a budget is exceeded (part of `make ci`)
 *
 * Posters are rendered separately (posters.ts) because they need a browser.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Document, NodeIO, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  dedup,
  getBounds,
  meshopt,
  prune,
  quantize,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import validator from 'gltf-validator';
import { BUDGET, xrAsset, type XRAsset } from '../../apps/site/src/lib/schema.ts';
import { L35, SOURCES, type Source } from './catalog.ts';
import { usdz, type MeshData } from './usdz.ts';

const root = join(import.meta.dirname, '..', '..');
const SRC = join(root, 'assets', 'source');
const OUT = join(root, 'apps', 'site', 'public', 'assets');
const CONTENT = join(root, 'apps', 'site', 'src', 'content', 'assets');
const REPORT = join(root, 'assets', 'report.json');
const check = process.argv.includes('--check');

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

const sha256 = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

/** World-space triangles of every primitive merged into one mesh (for USDZ). */
function meshData(doc: Document): MeshData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      appendPrimitive(prim, m, positions, normals, uvs, indices);
    }
  }
  return { positions, normals, uvs, indices };
}

function appendPrimitive(
  prim: Primitive,
  m: readonly number[],
  positions: number[],
  normals: number[],
  uvs: number[],
  indices: number[],
) {
  const pos = prim.getAttribute('POSITION');
  const nor = prim.getAttribute('NORMAL');
  const uv = prim.getAttribute('TEXCOORD_0');
  if (!pos || !nor || !uv) throw new Error('primitive needs POSITION, NORMAL and TEXCOORD_0');
  const base = positions.length / 3;
  const p: number[] = [0, 0, 0];
  const n: number[] = [0, 0, 0];
  const t: number[] = [0, 0];
  const at = (i: number) => m[i] ?? 0;
  for (let i = 0; i < pos.getCount(); i++) {
    pos.getElement(i, p);
    nor.getElement(i, n);
    uv.getElement(i, t);
    const [x = 0, y = 0, z = 0] = p;
    positions.push(
      at(0) * x + at(4) * y + at(8) * z + at(12),
      at(1) * x + at(5) * y + at(9) * z + at(13),
      at(2) * x + at(6) * y + at(10) * z + at(14),
    );
    const [a = 0, b = 0, c = 0] = n;
    const nx = at(0) * a + at(4) * b + at(8) * c;
    const ny = at(1) * a + at(5) * b + at(9) * c;
    const nz = at(2) * a + at(6) * b + at(10) * c;
    const len = Math.hypot(nx, ny, nz) || 1;
    normals.push(nx / len, ny / len, nz / len);
    uvs.push(t[0] ?? 0, t[1] ?? 0);
  }
  const idx = prim.getIndices();
  const count = idx ? idx.getCount() : pos.getCount();
  for (let i = 0; i < count; i++) indices.push(base + (idx ? idx.getScalar(i) : i));
}

function triangles(doc: Document): number {
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      n += (idx ? idx.getCount() : (prim.getAttribute('POSITION')?.getCount() ?? 0)) / 3;
    }
  }
  return n;
}

/** The part of the Khronos validator report we read (the package ships no types). */
interface ValidatorReport {
  issues: {
    numErrors: number;
    numWarnings: number;
    numInfos: number;
    messages: { code: string; message: string }[];
  };
}
const validateBytes = (
  validator as { validateBytes: (b: Uint8Array, o: object) => Promise<ValidatorReport> }
).validateBytes;

async function validate(bytes: Uint8Array, name: string) {
  const report = await validateBytes(bytes, { uri: name, maxIssues: 50 });
  const { numErrors, numWarnings } = report.issues;
  if (numErrors || numWarnings) {
    const msgs = report.issues.messages.map((m) => `${m.code}: ${m.message}`).slice(0, 5);
    throw new Error(
      `${name}: glTF validator ${numErrors} errors, ${numWarnings} warnings\n  ${msgs.join('\n  ')}`,
    );
  }
  return { errors: numErrors, warnings: numWarnings, infos: report.issues.numInfos };
}

export interface Built {
  asset: XRAsset;
  glb: Uint8Array;
  usdz: Uint8Array;
  report: {
    id: string;
    bytes_source: number;
    bytes: number;
    reduction_pct: number;
    gzip_source: number;
    gzip: number;
    triangles_source: number;
    triangles: number;
    validator: { errors: number; warnings: number; infos: number };
  };
}

export async function buildOne(s: Source): Promise<Built> {
  const sourceBytes = readFileSync(join(SRC, s.file));
  const source = await io.readBinary(sourceBytes);
  const trisSource = triangles(source);
  const texture = source.getRoot().listTextures()[0]?.getImage();
  if (!texture) throw new Error(`${s.file}: no palette texture`);
  const usdzBytes = usdz(meshData(source), s.id, texture);

  const doc = await io.readBinary(sourceBytes);
  await doc.transform(
    dedup(),
    prune(),
    weld(),
    quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 16 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      lossless: true,
      effort: 100,
      resize: [1024, 1024],
    }),
  );
  doc.getRoot().getAsset().generator = 'l54-webxr-galeria-assets scripts/assets/build.ts';
  const glb = await io.writeBinary(doc);
  const v = await validate(glb, `${s.id}.glb`);
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  if (!scene) throw new Error(`${s.file}: no scene`);
  const { min, max } = getBounds(scene);
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  const asset = xrAsset.parse({
    schema: 'xr-asset.v1',
    id: s.id,
    family: 'L35',
    kit: s.kit,
    name: s.name,
    alt: s.alt,
    files: {
      glb: `assets/${s.id}.glb`,
      usdz: `assets/${s.id}.usdz`,
      poster: `assets/${s.id}.avif`,
    },
    stats: {
      triangles: triangles(doc),
      bytes: glb.byteLength,
      bytes_source: sourceBytes.byteLength,
      textures: doc.getRoot().listTextures().length,
      materials: doc.getRoot().listMaterials().length,
    },
    real_size_m: { x: r3(max[0] - min[0]), y: r3(max[1] - min[1]), z: r3(max[2] - min[2]) },
    license: L35.license,
    pack_url: `${L35.repo}/releases/tag/${L35.tag}`,
    source: { file: s.file, repo: L35.repo, tag: L35.tag, sha256: sha256(sourceBytes) },
  });
  return {
    asset,
    glb,
    usdz: usdzBytes,
    report: {
      id: s.id,
      bytes_source: sourceBytes.byteLength,
      bytes: glb.byteLength,
      reduction_pct: Math.round((1 - glb.byteLength / sourceBytes.byteLength) * 1000) / 10,
      // What travels over the wire: Cloudflare compresses glb responses (gzip level 9 here).
      gzip_source: gzipSync(sourceBytes, { level: 9 }).byteLength,
      gzip: gzipSync(glb, { level: 9 }).byteLength,
      triangles_source: trisSource,
      triangles: asset.stats.triangles,
      validator: v,
    },
  };
}

function compare(file: string, data: Uint8Array | string, stale: string[]) {
  const want = typeof data === 'string' ? Buffer.from(data) : Buffer.from(data);
  if (!existsSync(file) || !readFileSync(file).equals(want))
    stale.push(file.slice(root.length + 1));
}

async function main() {
  const built: Built[] = [];
  for (const s of SOURCES) built.push(await buildOne(s));
  const totalSource = built.reduce((n, b) => n + b.report.bytes_source, 0);
  const total = built.reduce((n, b) => n + b.report.bytes, 0);
  const report = {
    schema: 'asset-pipeline-report.v1',
    budget: BUDGET,
    assets: built.map((b) => b.report),
    totals: {
      assets: built.length,
      bytes_source: totalSource,
      bytes: total,
      reduction_pct: Math.round((1 - total / totalSource) * 1000) / 10,
      gzip_reduction_pct:
        Math.round(
          (1 -
            built.reduce((n, b) => n + b.report.gzip, 0) /
              built.reduce((n, b) => n + b.report.gzip_source, 0)) *
            1000,
        ) / 10,
      usdz_bytes: built.reduce((n, b) => n + b.usdz.byteLength, 0),
    },
  };
  const room = built.map((b) => ({ src: `${b.asset.id}.glb`, label: b.asset.name.en }));
  const files: [string, Uint8Array | string][] = [
    ...built.flatMap((b): [string, Uint8Array | string][] => [
      [join(OUT, `${b.asset.id}.glb`), b.glb],
      [join(OUT, `${b.asset.id}.usdz`), b.usdz],
      [join(CONTENT, `${b.asset.id}.json`), JSON.stringify(b.asset, null, 2) + '\n'],
    ]),
    [join(OUT, 'room.json'), JSON.stringify(room, null, 2) + '\n'],
    [REPORT, JSON.stringify(report, null, 2) + '\n'],
  ];
  if (check) {
    const stale: string[] = [];
    for (const [f, d] of files) compare(f, d, stale);
    const posters = built.filter((b) => !existsSync(join(OUT, `${b.asset.id}.avif`)));
    if (posters.length) stale.push(...posters.map((b) => `poster missing: ${b.asset.id}.avif`));
    if (stale.length) {
      console.error(`assets are stale (run pnpm assets:build):\n  ${stale.join('\n  ')}`);
      process.exit(1);
    }
    console.log(
      `assets up to date: ${built.length} assets, ${total} bytes (−${report.totals.reduction_pct} %), 0 validator errors`,
    );
    return;
  }
  mkdirSync(OUT, { recursive: true });
  mkdirSync(CONTENT, { recursive: true });
  for (const [f, d] of files) writeFileSync(f, d);
  for (const b of built) {
    const r = b.report;
    console.log(
      `${r.id}: ${r.bytes_source} → ${r.bytes} bytes (−${r.reduction_pct} %), ${r.triangles} tris`,
    );
  }
  console.log(`total ${totalSource} → ${total} bytes (−${report.totals.reduction_pct} %)`);
}

if (import.meta.main) await main();
