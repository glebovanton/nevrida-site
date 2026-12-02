#!/usr/bin/env node
/** Nevrida: offline WebP optimization. No resizing or changes to image URLs.
 * Preview: npm run optimize:images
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

// Only photographic backgrounds/illustrations. Never touch typography, logos,
// frame-ready, ornamental frame parts, icons, fonts or the original crop.
function allowed(file) {
  return /^public\/artwork\/[a-z0-9-]+\.webp$/.test(file)
    || /^public\/figma\/song\/(?:intro-forest|tsyabe-mala-scene|texture-ready(?:-open)?)\.webp$/.test(file)
    || /^public\/figma\/home-v2\/(?:background-(?:top|bottom)|book|polaroids)-(?:desktop|mobile)\.webp$/.test(file)
    || /^public\/figma\/tales-v2\/(?:background-(?:desktop|mobile)|hero-(?:desktop|mobile)|art-[134]|art-2-(?:desktop|mobile)|book-(?:left|right)|finale-(?:desktop|mobile))\.webp$/.test(file)
    || /^public\/figma\/404\/background-(?:desktop|mobile)\.webp$/.test(file)
    || file === 'public/figma/about/band.webp'
    || file === 'public/decor/grunge.webp';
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

// Pixel checks use the decoded sRGB image, with exact alpha, RGB PSNR on
// visible pixels and mean block SSIM on luminance. These are guardrails,
// not a replacement for human visual approval.
async function compare(before, after, metadata) {
  const result = await sharp(after).metadata();
  if (result.format !== 'webp' || (result.pages ?? 1) !== 1 || (result.orientation ?? 1) !== (metadata.orientation ?? 1) || result.width !== metadata.width || result.height !== metadata.height || Boolean(result.hasAlpha) !== Boolean(metadata.hasAlpha)) {
    return { ok: false, reason: 'dimensions/alpha changed' };
  }
  if (metadata.icc && (!result.icc || !Buffer.from(metadata.icc).equals(Buffer.from(result.icc)))) {
    return { ok: false, reason: 'ICC profile changed' };
  }
  const decode = image => sharp(image).toColourspace('srgb').ensureAlpha().raw().toBuffer();
  const a = await decode(before);
  const b = await decode(after);
  let squared = 0, weights = 0, ssimSum = 0, blocks = 0;
  const w = metadata.width, h = metadata.height;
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
  return { ok: psnr >= MIN_PSNR && ssim >= MIN_SSIM, exact: a.equals(b), psnr: +psnr.toFixed(2), ssim: +ssim.toFixed(5), reason: 'quality guard' };
}

async function report(dir, plan) {
  const rows = plan.files.map((item, index) => {
    const source = encodeURI(`originals/${item.file}`);
    const target = encodeURI(`optimized/${item.file}`);
    return `<section><h2>${html(item.file)}</h2><p>${item.width} × ${item.height} · ${kib(item.beforeBytes)} → ${kib(item.afterBytes)} · −${Math.round((1 - item.afterBytes/item.beforeBytes)*100)}% · PSNR ${item.psnr} dB · SSIM ${item.ssim}</p><div class="pair"><figure><figcaption>Original · <a href="${source}" target="_blank">full size</a></figcaption><img loading="lazy" src="${source}" alt="Original ${index + 1}"></figure><figure><figcaption>Optimized · <a href="${target}" target="_blank">full size</a></figcaption><img loading="lazy" src="${target}" alt="Optimized ${index + 1}"></figure></div></section>`;
  }).join('\n');
  await fs.writeFile(path.join(dir, 'comparison.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nevrida image optimization preview</title><style>body{font:16px/1.5 system-ui,sans-serif;background:#191919;color:#eee;margin:24px}h1{font-size:24px}h2{font-size:16px;overflow-wrap:anywhere}a{color:#a7d4ff}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}figure{margin:0}img{display:block;width:100%;height:auto;background:#111}section{border-top:1px solid #555;padding:16px 0}figcaption{padding:8px 0}</style><h1>Nevrida · review before applying</h1><p>${plan.files.length} accepted candidates. Source images are unchanged. Compare at full size for fine texture and color.</p>${rows || '<p>No eligible savings.</p>'}</html>`);
}

async function preview(quality, lossless) {
  const { data: state } = await readState();
  const dir = await fs.mkdtemp(path.join(path.dirname(ROOT), 'nevrida-images-preview-'));
  const plan = { version: 1, root: ROOT, quality, lossless, sharp: sharp.versions.sharp, files: [] };
  const files = (await listFiles(rootPath('public'))).map(file => path.relative(ROOT, file).split(path.sep).join('/')).filter(allowed).sort();
  let beforeTotal = 0, afterTotal = 0;
  for (const file of files) {
    const before = await regularBytes(rootPath(file));
    if (before.length < MIN_BYTES) continue;
    const beforeHash = sha(before);
    if (state.files[file]?.outputHash === beforeHash) { console.log(`SKIP ${file}: already optimized`); continue; }
    const metadata = await sharp(before).metadata();
    if (metadata.format !== 'webp' || (metadata.pages ?? 1) !== 1 || (metadata.orientation ?? 1) !== 1) {
      console.log(`SKIP ${file}: unsupported format, animation or orientation`); continue;
    }
    const encoder = sharp(before);
    if (metadata.icc) encoder.keepIccProfile();
    const after = await encoder.webp({ quality, effort: 6, alphaQuality: 100, smartSubsample: true, lossless }).toBuffer();
    if (after.length > before.length * (1 - MIN_SAVINGS)) { console.log(`KEEP ${file}: saving < ${MIN_SAVINGS * 100}%`); continue; }
    const metrics = await compare(before, after, metadata);
    if (!metrics.ok) { console.log(`KEEP ${file}: ${metrics.reason} ${metrics.psnr ?? ''} ${metrics.ssim ?? ''}`); continue; }
    if (lossless && !metrics.exact) { console.log(`KEEP ${file}: decoded pixels differ`); continue; }
    const item = { file, beforeHash, outputHash: sha(after), beforeBytes: before.length, afterBytes: after.length, width: metadata.width, height: metadata.height, psnr: metrics.psnr, ssim: metrics.ssim };
    for (const [subdir, bytes] of [['originals', before], ['optimized', after]]) {
      const destination = path.join(dir, subdir, file);
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.writeFile(destination, bytes);
    }
    plan.files.push(item);
    beforeTotal += before.length;
    afterTotal += after.length;
    console.log(`READY ${file}: ${kib(before.length)} -> ${kib(after.length)} (${Math.round((1 - after.length / before.length) * 100)}% smaller), PSNR ${metrics.psnr}, SSIM ${metrics.ssim}`);
  }
  await fs.writeFile(path.join(dir, PLAN), json(plan));
  await report(dir, plan);
  console.log(`\nPreview only: ${plan.files.length} images, ${kib(beforeTotal)} -> ${kib(afterTotal)}, saved ${kib(beforeTotal - afterTotal)}.`);
  console.log(`Review: ${path.join(dir, 'comparison.html')}`);
  console.log(`Apply: npm run optimize:images -- --apply "${dir}"`);
  console.log('No project files changed. The preview contains original backups and the exact candidates.');
}

async function apply(previewPath) {
  const dir = await fs.realpath(previewPath);
  if (path.dirname(dir) !== path.dirname(ROOT) || !path.basename(dir).startsWith('nevrida-images-preview-')) fail('Use a preview directory generated alongside this repository');
  const plan = JSON.parse(await fs.readFile(path.join(dir, PLAN), 'utf8'));
  if (plan.version !== 1 || plan.root !== ROOT || !Array.isArray(plan.files)) fail('Preview belongs to another project');
  const { data: state, bytes: previousState } = await readState();
  const pending = [];
  const seen = new Set();
  // Validate ALL candidates before writing any file. Do not silently overwrite
  // assets edited since the preview or apply a preview from another checkout.
  for (const item of plan.files) {
    if (!allowed(item.file) || seen.has(item.file)) fail(`Unexpected preview path: ${item.file}`);
    seen.add(item.file);
    const file = rootPath(item.file);
    const current = await regularBytes(file);
    const before = await regularBytes(path.join(dir, 'originals', item.file));
    const after = await regularBytes(path.join(dir, 'optimized', item.file));
    if (sha(before) !== item.beforeHash || sha(after) !== item.outputHash) fail(`Preview changed: ${item.file}`);
    if (sha(current) === item.outputHash && state.files[item.file]?.outputHash === item.outputHash) continue;
    if (sha(current) !== item.beforeHash) fail(`Original changed: ${item.file}. Generate a fresh preview.`);
    const meta = await sharp(before).metadata();
    const metrics = await compare(before, after, meta);
    if (after.length > before.length * (1 - MIN_SAVINGS) || !metrics.ok || (plan.lossless && !metrics.exact)) fail(`Candidate failed validation: ${item.file}`);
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
      state.files[entry.item.file] = { sourceHash: entry.item.beforeHash, outputHash: entry.item.outputHash, quality: plan.quality, lossless: plan.lossless };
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
  if (args.includes('--help')) { console.log('Preview: npm run optimize:images [-- --quality=90 | --lossless]\nApply: npm run optimize:images -- --apply /path/to/preview'); return; }
  if (args[0] === '--apply') {
    if (args.length !== 2) fail('Pass the exact preview directory printed by the preview command');
    return apply(args[1]);
  }
  if (args.some(arg => arg !== '--lossless' && !/^--quality=\d+$/.test(arg))) fail('Unknown option. See --help.');
  const quality = Number(args.find(arg => arg.startsWith('--quality='))?.split('=')[1] ?? 90);
  if (!Number.isInteger(quality) || quality < 80 || quality > 100) fail('Quality must be 80–100');
  return preview(quality, args.includes('--lossless'));
}

main().catch(error => { console.error(`STOP: ${error.message}`); process.exitCode = 1; });
