#!/usr/bin/env node
/** Nevrida: offline WebP optimization. Preserve aspect ratio and image URLs.
 * Preview (photos/art <= 1920; backgrounds/textures compression only): npm run optimize:images
 * Compression only: npm run optimize:images -- --no-resize
 * Strict lossless (no resizing): npm run optimize:images -- --lossless
 * Apply the reviewed preview: npm run optimize:images -- --apply /path/to/preview
 */
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';

const ROOT = await fs.realpath(fileURLToPath(new URL('../', import.meta.url)));
const STATE = 'scripts/image-optimization-state.json';
const PLAN = 'plan.json';
const PLAN_VERSION = 3;
const MAX_EDGE = 1920;
const MIN_BYTES = 100 * 1024;
const MIN_SAVINGS = 0.12;
const MIN_PSNR = 38;
const MIN_SSIM = 0.985;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const kib = bytes => `${(bytes / 1024).toFixed(1)} KiB`;
const rootPath = relative => path.join(ROOT, relative);
const json = value => JSON.stringify(value, null, 2) + '\n';
const html = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const fail = message => { throw new Error(message); };

// Explicit allowlist by asset role, shared by preview and apply. Unknown files
// (including logos, SVG, fonts, frames and ornaments) are never processed.
// Song scenes count as illustrations, even when rendered as CSS backgrounds.
const IMAGE_POLICIES = [
  {
    mode: 'compress-only',
    paths: [
      /^public\/figma\/home-v2\/background-(?:top|bottom)-(?:desktop|mobile)\.webp$/,
      /^public\/figma\/tales-v2\/background-(?:desktop|mobile)\.webp$/,
      /^public\/figma\/404\/background-(?:desktop|mobile)\.webp$/,
      /^public\/figma\/song\/texture-ready(?:-open)?\.webp$/,
      /^public\/decor\/grunge\.webp$/,
    ],
  },
  {
    mode: 'illustration',
    paths: [
      /^public\/artwork\/[a-z0-9-]+\.webp$/,
      /^public\/figma\/song\/(?:intro-forest|tsyabe-mala-scene)\.webp$/,
      /^public\/figma\/home-v2\/(?:book|polaroids)-(?:desktop|mobile)\.webp$/,
      /^public\/figma\/tales-v2\/(?:hero-(?:desktop|mobile)|art-[134]|art-2-(?:desktop|mobile)|book-(?:left|right)|finale-(?:desktop|mobile))\.webp$/,
      /^public\/figma\/about\/band\.webp$/,
    ],
  },
];

function imagePolicy(file) {
  const rule = IMAGE_POLICIES.find(({ paths }) => paths.some(pattern => pattern.test(file)));
  return rule?.mode ?? null;
}

function edgeLimit(policy, maxEdge) {
  return policy === 'illustration' ? maxEdge : null;
}

async function listFiles(dir) {
  const results = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const child = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...await listFiles(child));
    else if (entry.isFile()) results.push(child);
  }
  return results;
}

async function readState() {
  try {
    const bytes = await fs.readFile(rootPath(STATE));
    const data = JSON.parse(bytes);
    if (data.version !== 1 || !data.files || typeof data.files !== 'object') fail('Invalid optimization state');
    return { data, bytes };
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return { data: { version: 1, files: {} }, bytes: null };
  }
}

async function writeAtomic(file, bytes) {
  const temp = `${file}.optimize-${process.pid}.tmp`;
  try {
    await fs.writeFile(temp, bytes, { flag: 'wx' });
    await fs.rename(temp, file);
  } finally {
    await fs.rm(temp, { force: true });
  }
}

async function regularBytes(file) {
  if (!(await fs.lstat(file)).isFile() || await fs.realpath(file) !== file) fail(`Not a regular local file: ${file}`);
  return fs.readFile(file);
}

function needsResize(metadata, maxEdge) {
  return maxEdge !== null && Math.max(metadata.width, metadata.height) > maxEdge;
}

// A single pipeline definition for encoding and the reference comparison.
// Fit inside a square: no cropping, stretching or upscaling.
function resizeToLimit(image, metadata, maxEdge) {
  return needsResize(metadata, maxEdge)
    ? image.resize({ width: maxEdge, height: maxEdge, fit: 'inside', withoutEnlargement: true, kernel: sharp.kernel.lanczos3 })
    : image;
}

function supported(metadata) {
  return metadata.format === 'webp' && (metadata.pages ?? 1) === 1 && (metadata.orientation ?? 1) === 1;
}

function dimensionLabel(before, after) {
  const source = `${before.width} × ${before.height}`;
  return before.width === after.width && before.height === after.height
    ? source
    : `${source} → ${after.width} × ${after.height}`;
}

// Keep the original byte-saving threshold for ordinary compression. An
// oversized image is worth resizing even below that threshold: it uses fewer
// decoded pixels. Never accept an increase in encoded file size.
function savesEnough(beforeBytes, afterBytes, resized) {
  return afterBytes <= beforeBytes * (resized ? 1 : 1 - MIN_SAVINGS);
}

// Compare compression at the actual output resolution, not the original
// 8K resolution. Exact alpha, RGB PSNR and block SSIM remain guardrails.
// Resizing itself loses detail; the report requires visual approval.
async function compare(before, after, metadata, maxEdge) {
  const result = await sharp(after).metadata();
  if (!supported(metadata) || !supported(result) || Boolean(result.hasAlpha) !== Boolean(metadata.hasAlpha)) {
    return { ok: false, reason: 'format/orientation/alpha changed' };
  }
  if ((maxEdge !== null && Math.max(result.width, result.height) > maxEdge)
      || result.width > metadata.width || result.height > metadata.height) {
    return { ok: false, reason: 'size limit exceeded or image enlarged' };
  }
  if (metadata.icc && (!result.icc || !Buffer.from(metadata.icc).equals(Buffer.from(result.icc)))) {
    return { ok: false, reason: 'ICC profile changed' };
  }
  const decode = image => image.toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { data: a, info } = await decode(resizeToLimit(sharp(before), metadata, maxEdge));
  if (result.width !== info.width || result.height !== info.height) {
    return { ok: false, reason: 'unexpected output dimensions' };
  }
  const { data: b } = await decode(sharp(after));
  let squared = 0, weights = 0, ssimSum = 0, blocks = 0;
  const w = info.width, h = info.height;
  const luma = (v, i) => (0.2126 * v[i] + 0.7152 * v[i + 1] + 0.0722 * v[i + 2]) * v[i + 3] / 255;
  for (let y = 0; y < h; y += 8) {
    for (let x = 0; x < w; x += 8) {
      let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
      for (let dy = y; dy < Math.min(y + 8, h); dy++) {
        for (let dx = x; dx < Math.min(x + 8, w); dx++) {
          const i = (dy * w + dx) * 4;
          if (a[i + 3] !== b[i + 3]) return { ok: false, reason: 'alpha pixels changed' };
          const weight = a[i + 3] / 255;
          for (let c = 0; c < 3; c++) squared += weight * (a[i + c] - b[i + c]) ** 2;
          weights += weight * 3;
          const la = luma(a, i), lb = luma(b, i);
          n++; sa += la; sb += lb; saa += la * la; sbb += lb * lb; sab += la * lb;
        }
      }
      const ma = sa / n, mb = sb / n;
      const va = Math.max(0, saa / n - ma * ma), vb = Math.max(0, sbb / n - mb * mb);
      const cov = sab / n - ma * mb;
      const c1 = (0.01 * 255) ** 2, c2 = (0.03 * 255) ** 2;
      ssimSum += ((2 * ma * mb + c1) * (2 * cov + c2)) / ((ma * ma + mb * mb + c1) * (va + vb + c2));
      blocks++;
    }
  }
  const psnr = squared === 0 || weights === 0 ? 99 : 10 * Math.log10(255 ** 2 / (squared / weights));
  const ssim = ssimSum / blocks;
  return { ok: psnr >= MIN_PSNR && ssim >= MIN_SSIM, exact: a.equals(b), width: w, height: h, psnr: +psnr.toFixed(2), ssim: +ssim.toFixed(5), reason: 'quality guard' };
}

// Higher quality is a fallback only for resized images. Do not silently
// weaken the original quality or file-size guards to reach the size limit.
async function makeCandidate(before, metadata, quality, lossless, maxEdge) {
  const resized = needsResize(metadata, maxEdge);
  const qualities = resized && !lossless
    ? [...new Set([quality, Math.min(quality + 5, 100), Math.min(quality + 10, 100)])]
    : [quality];
  let reason = 'no acceptable candidate';
  for (const candidateQuality of qualities) {
    const encoder = resizeToLimit(sharp(before), metadata, maxEdge);
    if (metadata.icc) encoder.keepIccProfile();
    const after = await encoder.webp({ quality: candidateQuality, effort: 6, alphaQuality: 100, smartSubsample: true, lossless }).toBuffer();
    if (!savesEnough(before.length, after.length, resized)) {
      return { reason: resized ? 'resized candidate increases file size' : `saving < ${MIN_SAVINGS * 100}%` };
    }
    const metrics = await compare(before, after, metadata, maxEdge);
    if (!metrics.ok) {
      reason = `${metrics.reason} ${metrics.psnr ?? ''} ${metrics.ssim ?? ''}`.trim();
      if (metrics.reason === 'quality guard') continue;
      return { reason };
    }
    if (lossless && !metrics.exact) return { reason: 'decoded pixels differ' };
    return { after, metrics, quality: candidateQuality };
  }
  return { reason };
}

async function report(dir, plan) {
  const rows = plan.files.map((item, index) => {
    const source = encodeURI(`originals/${item.file}`);
    const target = encodeURI(`optimized/${item.file}`);
    return `<section><h2>${html(item.file)}</h2><p>${item.policy === 'compress-only' ? 'Background/texture: compression only' : 'Photo/illustration'} · ${dimensionLabel({ width: item.beforeWidth, height: item.beforeHeight }, item)} · ${kib(item.beforeBytes)} → ${kib(item.afterBytes)} · −${Math.round((1 - item.afterBytes/item.beforeBytes)*100)}% · ${plan.lossless ? 'Lossless' : `Quality ${item.quality}`} · PSNR ${item.psnr} dB · SSIM ${item.ssim}</p><div class="pair"><figure><figcaption>Original · <a href="${source}" target="_blank">full size</a></figcaption><img loading="lazy" src="${source}" alt="Original ${index + 1}"></figure><figure><figcaption>Optimized · <a href="${target}" target="_blank">full size</a></figcaption><img loading="lazy" src="${target}" alt="Optimized ${index + 1}"></figure></div></section>`;
  }).join('\n');
  await fs.writeFile(path.join(dir, 'comparison.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nevrida image optimization preview</title><style>body{font:16px/1.5 system-ui,sans-serif;background:#191919;color:#eee;margin:24px}h1{font-size:24px}h2{font-size:16px;overflow-wrap:anywhere}a{color:#a7d4ff}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}figure{margin:0}img{display:block;width:100%;height:auto;background:#111}section{border-top:1px solid #555;padding:16px 0}figcaption{padding:8px 0}</style><h1>Nevrida · review before applying</h1><p>${plan.files.length} accepted candidates. Source images are unchanged. ${plan.maxEdge === null ? 'Resizing disabled for all images.' : `Photo/illustration long edge limit: ${plan.maxEdge} px.`} Backgrounds and textures always retain their original pixel dimensions. PSNR/SSIM for resized images compare with the original at the output resolution; resizing can remove fine detail. Compare at full size before applying.</p>${rows || '<p>No eligible savings.</p>'}</html>`);
}

async function preview(quality, lossless, maxEdge) {
  const { data: state } = await readState();
  const dir = await fs.mkdtemp(path.join(path.dirname(ROOT), 'nevrida-images-preview-'));
  const plan = { version: PLAN_VERSION, root: ROOT, quality, lossless, maxEdge, sharp: sharp.versions.sharp, files: [] };
  const files = (await listFiles(rootPath('public'))).map(file => path.relative(ROOT, file).split(path.sep).join('/')).filter(file => imagePolicy(file) !== null).sort();
  let beforeTotal = 0, afterTotal = 0, oversizedKept = 0;
  for (const file of files) {
    const policy = imagePolicy(file);
    const fileMaxEdge = edgeLimit(policy, maxEdge);
    const before = await regularBytes(rootPath(file));
    const metadata = await sharp(before).metadata();
    const resized = needsResize(metadata, fileMaxEdge);
    if (before.length < MIN_BYTES && !resized) continue;
    if (!supported(metadata)) {
      if (resized) oversizedKept++;
      console.log(`SKIP ${file}: unsupported format, animation or orientation${resized ? ' (above size limit)' : ''}`); continue;
    }
    const beforeHash = sha(before);
    if (state.files[file]?.outputHash === beforeHash && !resized) { console.log(`SKIP ${file}: already optimized`); continue; }
    if (state.files[file]?.outputHash === beforeHash && resized) {
      console.log(`RESIZE ${file}: previously optimized, still above ${fileMaxEdge} px; review the new result`);
    }
    const candidate = await makeCandidate(before, metadata, quality, lossless, fileMaxEdge);
    if (!candidate.after) {
      if (resized) oversizedKept++;
      console.log(`KEEP ${file}: ${candidate.reason}${resized ? ' (above size limit)' : ''}`); continue;
    }
    const { after, metrics, quality: actualQuality } = candidate;
    const item = { file, policy, maxEdge: fileMaxEdge, beforeHash, outputHash: sha(after), beforeBytes: before.length, afterBytes: after.length, beforeWidth: metadata.width, beforeHeight: metadata.height, width: metrics.width, height: metrics.height, quality: actualQuality, psnr: metrics.psnr, ssim: metrics.ssim };
    for (const [subdir, bytes] of [['originals', before], ['optimized', after]]) {
      const destination = path.join(dir, subdir, file);
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.writeFile(destination, bytes);
    }
    plan.files.push(item);
    beforeTotal += before.length;
    afterTotal += after.length;
    console.log(`READY ${file}: ${policy === 'compress-only' ? 'compression only (dimensions preserved)' : resized ? 'resized illustration' : 'illustration (dimensions preserved)'} · ${dimensionLabel(metadata, item)} · ${kib(before.length)} -> ${kib(after.length)} (${Math.round((1 - after.length / before.length) * 100)}% smaller), ${lossless ? 'lossless' : `quality ${actualQuality}`}, PSNR ${metrics.psnr}, SSIM ${metrics.ssim}`);
  }
  await fs.writeFile(path.join(dir, PLAN), json(plan));
  await report(dir, plan);
  console.log(`\nPreview only: ${plan.files.length} images, ${kib(beforeTotal)} -> ${kib(afterTotal)}, saved ${kib(beforeTotal - afterTotal)}.`);
  if (oversizedKept) console.log(`WARNING: ${oversizedKept} oversized image(s) kept unchanged by the safety guards.`);
  console.log(`Review: ${path.join(dir, 'comparison.html')}`);
  console.log(`Apply: npm run optimize:images -- --apply "${dir}"`);
  console.log('No project files changed. The preview contains original backups and the exact candidates.');
}

async function apply(previewPath) {
  const dir = await fs.realpath(previewPath);
  if (path.dirname(dir) !== path.dirname(ROOT) || !path.basename(dir).startsWith('nevrida-images-preview-')) fail('Use a preview directory generated alongside this repository');
  const plan = JSON.parse(await fs.readFile(path.join(dir, PLAN), 'utf8'));
  if (plan.version !== PLAN_VERSION) fail('Preview uses an older format. Generate a fresh preview.');
  if (plan.root !== ROOT || !Array.isArray(plan.files)) fail('Preview belongs to another project');
  if (![null, MAX_EDGE].includes(plan.maxEdge) || typeof plan.lossless !== 'boolean' || (plan.lossless && plan.maxEdge !== null) || !Number.isInteger(plan.quality) || plan.quality < 80 || plan.quality > 100) fail('Invalid preview settings');
  const { data: state, bytes: previousState } = await readState();
  const pending = [];
  const seen = new Set();
  // Validate ALL candidates before writing any file. Do not silently overwrite
  // assets edited since the preview or apply a preview from another checkout.
  for (const item of plan.files) {
    const policy = typeof item.file === 'string' ? imagePolicy(item.file) : null;
    if (!policy || seen.has(item.file)) fail(`Unexpected preview path: ${item.file}`);
    const fileMaxEdge = edgeLimit(policy, plan.maxEdge);
    if (item.policy !== policy || item.maxEdge !== fileMaxEdge) fail(`Asset policy changed: ${item.file}. Generate a fresh preview.`);
    seen.add(item.file);
    const file = rootPath(item.file);
    const current = await regularBytes(file);
    const before = await regularBytes(path.join(dir, 'originals', item.file));
    const after = await regularBytes(path.join(dir, 'optimized', item.file));
    if (sha(before) !== item.beforeHash || sha(after) !== item.outputHash) fail(`Preview changed: ${item.file}`);
    if (sha(current) === item.outputHash && state.files[item.file]?.outputHash === item.outputHash) continue;
    if (sha(current) !== item.beforeHash) fail(`Original changed: ${item.file}. Generate a fresh preview.`);
    const meta = await sharp(before).metadata();
    const resized = needsResize(meta, fileMaxEdge);
    const metrics = await compare(before, after, meta, fileMaxEdge);
    if (!savesEnough(before.length, after.length, resized) || !metrics.ok || (plan.lossless && !metrics.exact)
        || item.beforeWidth !== meta.width || item.beforeHeight !== meta.height || item.width !== metrics.width || item.height !== metrics.height
        || item.beforeBytes !== before.length || item.afterBytes !== after.length
        || !Number.isInteger(item.quality) || item.quality < plan.quality || item.quality > 100) fail(`Candidate failed validation: ${item.file}`);
    pending.push({ item, file, before, after });
  }
  if (!pending.length) { console.log('Nothing to apply.'); return; }
  const changed = [];
  let stateWritten = false;
  try {
    for (const entry of pending) {
      if (sha(await regularBytes(entry.file)) !== entry.item.beforeHash) fail(`Original changed during apply: ${entry.item.file}`);
      await writeAtomic(entry.file, entry.after);
      changed.push(entry);
      state.files[entry.item.file] = { sourceHash: entry.item.beforeHash, outputHash: entry.item.outputHash, quality: entry.item.quality, lossless: plan.lossless, maxEdge: entry.item.maxEdge };
      console.log(`APPLIED ${entry.item.file}`);
    }
    const check = spawnSync(process.execPath, ['scripts/check-content.mjs'], { cwd: ROOT, stdio: 'inherit' });
    if (check.error || check.status !== 0) fail('Content check failed');
    await writeAtomic(rootPath(STATE), Buffer.from(json(state)));
    stateWritten = true;
  } catch (error) {
    for (const entry of changed.reverse()) await writeAtomic(entry.file, entry.before);
    if (stateWritten) {
      if (previousState) await writeAtomic(rootPath(STATE), previousState);
      else await fs.rm(rootPath(STATE), { force: true });
    }
    throw error;
  }
  const saved = pending.reduce((total, entry) => total + entry.before.length - entry.after.length, 0);
  console.log(`\nApplied ${pending.length} images; saved ${kib(saved)}.`);
  console.log(`Original backups: ${path.join(dir, 'originals')}`);
  console.log('Keep scripts/image-optimization-state.json in Git to prevent repeated lossy encoding.');
  console.log('Next: npm run verify && git diff --check; inspect the static site before committing.');
}

async function main() {
  if (JSON.parse(await fs.readFile(rootPath('package.json'), 'utf8')).name !== 'nevrida-site') fail('Expected nevrida-site repository');
  const args = process.argv.slice(2);
  if (args.includes('--help')) { console.log('Preview: npm run optimize:images [-- --quality=90]\nDefault: fit eligible WebP photos/illustrations within 1920 × 1920, without cropping or enlargement.\nBackgrounds/textures: compression only, original dimensions preserved.\nOther assets: untouched.\nCompression only: --no-resize\nStrict lossless (no resizing): --lossless\nApply: npm run optimize:images -- --apply /path/to/preview'); return; }
  if (args[0] === '--apply') {
    if (args.length !== 2) fail('Pass the exact preview directory printed by the preview command');
    return apply(args[1]);
  }
  if (args.some(arg => !['--lossless', '--no-resize'].includes(arg) && !/^--quality=\d+$/.test(arg))) fail('Unknown option. See --help.');
  const quality = Number(args.find(arg => arg.startsWith('--quality='))?.split('=')[1] ?? 90);
  if (!Number.isInteger(quality) || quality < 80 || quality > 100) fail('Quality must be 80–100');
  const lossless = args.includes('--lossless');
  const maxEdge = lossless || args.includes('--no-resize') ? null : MAX_EDGE;
  return preview(quality, lossless, maxEdge);
}

main().catch(error => { console.error(`STOP: ${error.message}`); process.exitCode = 1; });
