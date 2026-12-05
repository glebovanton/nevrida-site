#!/usr/bin/env node
/** Offline responsive artwork for the static Next.js export.
 * Originals, Figma backgrounds, ornaments, logos, frames and fonts are untouched.
 * Run after the existing image optimizer. Commit generated assets + manifest.
 */
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = await fs.realpath(fileURLToPath(new URL('../', import.meta.url)));
const PUBLIC = path.join(ROOT, 'public');
const MANIFEST = path.join(ROOT, 'src/data/responsive-images.generated.json');
const OUTPUT = path.join(PUBLIC, 'responsive');
const WIDTHS = [480, 768, 1080, 1440, 1920];
const MIN_SAVINGS = .12;
const MIN_PSNR = 38;
const MIN_SSIM = .985;
const VERSION = 2;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const readJSON = async file => JSON.parse(await fs.readFile(file, 'utf8'));
const kib = n => `${(n / 1024).toFixed(1)} KiB`;
const fail = message => { throw new Error(message); };
const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

// Only images actually consumed by ResponsivePicture / AboutPage.
// SongPage uses its original Figma CSS backgrounds; never crop them here.
const sources = [
  ...['book', 'polaroids'].flatMap(name => ['desktop', 'mobile'].map(mode => `/figma/home-v2/${name}-${mode}.webp`)),
  ...['hero-desktop', 'hero-mobile', 'art-1', 'art-2-desktop', 'art-2-mobile', 'art-3', 'art-4', 'book-left', 'book-right', 'finale-desktop', 'finale-mobile'].map(name => `/figma/tales-v2/${name}.webp`),
  '/figma/about/band.webp',
].sort();
const validSource = src => sources.includes(src);
const local = src => path.join(PUBLIC, src.slice(1));
const sourceInfo = new Map();
const generated = new Map();

async function getSource(src) {
  if (!validSource(src)) fail(`Unsupported artwork path: ${src}`);
  if (sourceInfo.has(src)) return sourceInfo.get(src);
  const file = local(src);
  if (!(await fs.lstat(file)).isFile() || await fs.realpath(file) !== file) fail(`Not a regular local asset: ${src}`);
  const bytes = await fs.readFile(file);
  const meta = await sharp(bytes).metadata();
  if (meta.format !== 'webp' || (meta.pages ?? 1) !== 1 || (meta.orientation ?? 1) !== 1 || !meta.width || !meta.height) fail(`Unsupported image: ${src}`);
  const source = { src, bytes, meta, hash: sha(bytes) };
  sourceInfo.set(src, source);
  return source;
}

// Compare encoding against the same-resolution reference, as in the
// existing optimizer. Resampling is not pixel-lossless: inspect the report.
function qualityMetrics(a, b, width, height) {
  let squared = 0, weights = 0, sum = 0, blocks = 0;
  const luma = (v, i) => (.2126 * v[i] + .7152 * v[i+1] + .0722 * v[i+2]) * v[i+3] / 255;
  for (let y = 0; y < height; y += 8) {
    for (let x = 0; x < width; x += 8) {
      let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
      for (let dy = y; dy < Math.min(y+8, height); dy++) {
        for (let dx = x; dx < Math.min(x+8, width); dx++) {
          const i = (dy * width + dx) * 4;
          if (a[i+3] !== b[i+3]) return null;
          const weight = a[i+3] / 255;
          for (let c = 0; c < 3; c++) squared += weight * (a[i+c] - b[i+c]) ** 2;
          weights += weight * 3;
          const la = luma(a, i), lb = luma(b, i);
          n++; sa += la; sb += lb; saa += la*la; sbb += lb*lb; sab += la*lb;
        }
      }
      const ma = sa/n, mb = sb/n;
      const va = Math.max(0, saa/n-ma*ma), vb = Math.max(0, sbb/n-mb*mb), cov = sab/n-ma*mb;
      const c1 = (.01*255)**2, c2 = (.03*255)**2;
      sum += ((2*ma*mb+c1)*(2*cov+c2))/((ma*ma+mb*mb+c1)*(va+vb+c2));
      blocks++;
    }
  }
  const psnr = squared === 0 || weights === 0 ? 99 : 10*Math.log10(255**2/(squared/weights));
  const ssim = sum/blocks;
  return psnr >= MIN_PSNR && ssim >= MIN_SSIM ? { psnr: +psnr.toFixed(2), ssim: +ssim.toFixed(5) } : null;
}

function pipeline(source, width) {
  let image = sharp(source.bytes);
  if (width < source.meta.width) image = image.resize({ width, withoutEnlargement: true, kernel: sharp.kernel.lanczos3 });
  return image;
}

async function candidate(source, width, quality, maxBytes) {
  const ref = await pipeline(source, width).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const q of [...new Set([quality, Math.min(quality+5, 100), Math.min(quality+10, 100)])]) {
    const encoder = pipeline(source, width);
    if (source.meta.icc) encoder.keepIccProfile();
    const bytes = await encoder.webp({ quality:q, effort:6, alphaQuality:100, smartSubsample:true }).toBuffer();
    if (bytes.length > maxBytes) return null;
    const meta = await sharp(bytes).metadata();
    if (meta.width !== ref.info.width || meta.height !== ref.info.height || meta.format !== 'webp') return null;
    if (source.meta.icc && (!meta.icc || !Buffer.from(meta.icc).equals(Buffer.from(source.meta.icc)))) return null;
    const decoded = await sharp(bytes).toColourspace('srgb').ensureAlpha().raw().toBuffer();
    const metrics = qualityMetrics(ref.data, decoded, meta.width, meta.height);
    if (!metrics) continue;
    const hash = sha(bytes);
    const src = `/responsive/${path.basename(source.src, '.webp')}-${meta.width}w-${hash.slice(0,16)}.webp`;
    return { image: { src, width:meta.width, height:meta.height, bytes:bytes.length }, bytes, metrics, quality:q };
  }
  return null;
}

function retain(result) {
  generated.set(result.image.src, result);
  return result.image;
}

async function makeSet(source, quality) {
  const original = { src: source.src, width: source.meta.width, height: source.meta.height, bytes: source.bytes.length };
  const variants = [];
  let budget = original.bytes * (1-MIN_SAVINGS);
  // Descending widths: keep only candidates that save bytes over the next larger one.
  for (const width of [...WIDTHS].reverse()) {
    if (width >= original.width || width > original.width * .92 || budget < 12*1024) continue;
    const result = await candidate(source, width, quality, budget);
    if (!result) continue;
    variants.unshift(retain(result));
    budget = result.image.bytes * (1-MIN_SAVINGS);
  }
  return { ...original, variants };
}

async function writeAtomic(file, data) {
  const temp = `${file}.tmp-${process.pid}`;
  try { await fs.writeFile(temp, data, { flag:'wx' }); await fs.rename(temp,file); }
  finally { await fs.rm(temp,{force:true}); }
}

async function report(manifest, directory) {
  const rows = Object.entries(manifest.images).flatMap(([src,image]) => image.variants.map(v => ({ original:src, v })));
  const items = rows.map(({original,v}) => {
    const result = generated.get(v.src);
    const before = sourceInfo.get(original);
    const pct = Math.round((1-v.bytes/before.bytes.length)*100);
    const url = src => escapeHTML(pathToFileURL(local(src)).href);
    const orig = url(original), after = url(v.src);
    const metrics = result ? `Q${result.quality}, PSNR ${result.metrics.psnr}, SSIM ${result.metrics.ssim}` : 'Reused: source and variant hashes verified';
    return `<section><h2>${escapeHTML(original)}</h2><p>Full source, no crop. ${v.width}x${v.height} · ${kib(before.bytes.length)} → ${kib(v.bytes)} (−${pct}%) · ${metrics}</p><div class="pair"><figure><figcaption>Original · <a href="${orig}">full size</a></figcaption><img loading="lazy" src="${orig}"></figure><figure><figcaption>Generated · <a href="${after}">full size</a></figcaption><img loading="lazy" src="${after}"></figure></div></section>`;
  }).join('\n');
  await fs.writeFile(path.join(directory,'comparison.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nevrida responsive artwork</title><style>body{font:16px/1.5 system-ui;background:#191919;color:#eee;margin:24px}a{color:#acf}h2{font-size:16px;overflow-wrap:anywhere}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}figure{margin:0}img{display:block;width:100%;height:auto}section{border-top:1px solid #555;padding:16px 0}</style><h1>Nevrida responsive artwork</h1><p>Originals are unchanged. Compare the website itself at 360px and 1440px with multiple device pixel ratios before deployment. Song backgrounds and Figma geometry are not processed.</p>${items || '<p>No eligible variants.</p>'}</html>`);
}

const validQuality = q => Number.isInteger(q) && q >= 80 && q <= 100;
const sameSources = record => record && Object.keys(record).sort().join('\n') === sources.join('\n');
const variantName = /^[a-z0-9-]+-\d+w-[a-f0-9]{16}\.webp$/;

// Validate cache entries before reuse; a missing/corrupt generated file is rebuilt.
async function checkEntry(entry, source) {
  const {src, meta, bytes} = source;
  if (!entry || entry.src !== src || entry.width !== meta.width || entry.height !== meta.height || entry.bytes !== bytes.length || !Array.isArray(entry.variants)) fail(`Wrong source metadata: ${src}`);
  let next = entry;
  for (const v of [...entry.variants].reverse()) {
    if (!v || !Number.isInteger(v.width) || !WIDTHS.includes(v.width) || v.width >= next.width || !Number.isInteger(v.height) || v.height <= 0 || !Number.isInteger(v.bytes) || v.bytes <= 0 || v.bytes > next.bytes * (1-MIN_SAVINGS)) fail(`Invalid variant metadata: ${src}`);
    if (typeof v.src !== 'string' || !v.src.startsWith('/responsive/') || !variantName.test(v.src.slice('/responsive/'.length))) fail(`Unexpected generated path: ${v.src}`);
    const file = local(v.src);
    if (!(await fs.lstat(file)).isFile() || await fs.realpath(file) !== file) fail(`Not a regular local variant: ${v.src}`);
    const b = await fs.readFile(file);
    const expected = `/responsive/${path.basename(src, '.webp')}-${v.width}w-${sha(b).slice(0,16)}.webp`;
    if (v.src !== expected || b.length !== v.bytes) fail(`Generated asset changed: ${v.src}`);
    const m = await sharp(b).metadata();
    if (m.format !== 'webp' || m.width !== v.width || m.height !== v.height || Math.abs(v.height - v.width * meta.height / meta.width) > 1) fail(`Wrong variant dimensions: ${v.src}`);
    next = v;
  }
}

async function check(manifest) {
  if (manifest.version !== VERSION || !validQuality(manifest.quality) || !sameSources(manifest.sourceHashes) || !sameSources(manifest.images) || !manifest.songMobile || Object.keys(manifest.songMobile).length) fail('Generate responsive images first (current manifest format required)');
  let count = 0;
  for (const src of sources) {
    const source = await getSource(src);
    if (manifest.sourceHashes[src] !== source.hash) fail(`Source changed: ${src}; regenerate responsive images`);
    await checkEntry(manifest.images[src],source);
    count += manifest.images[src].variants.length;
  }
  console.log(`OK: ${sources.length} original sources, ${count} responsive references; no stale images.`);
}

async function main() {
  if ((await readJSON(path.join(ROOT,'package.json'))).name !== 'nevrida-site') fail('Expected nevrida-site repository');
  const args = process.argv.slice(2);
  if (args.includes('--help')) { console.log('Generate changed/missing images: npm run generate:responsive-images [-- --quality=90]\nRebuild all: npm run generate:responsive-images -- --force\nVerify: npm run generate:responsive-images -- --check'); return; }
  if (args.some(arg => !['--check','--force'].includes(arg) && !/^--quality=\d+$/.test(arg))) fail('Unknown option. See --help.');
  if (args.includes('--check') && args.includes('--force')) fail('Use --check or --force, not both');
  const qualityArg = args.find(a=>a.startsWith('--quality='));
  const quality = Number(qualityArg?.split('=')[1] ?? 90);
  if (!validQuality(quality)) fail('Quality must be 80–100');
  if (args.includes('--check')) {
    const manifest = await readJSON(MANIFEST);
    if (qualityArg && manifest.quality !== quality) fail('Manifest quality differs from requested quality');
    return check(manifest);
  }
  await fs.mkdir(OUTPUT,{recursive:true});
  if (await fs.realpath(OUTPUT) !== OUTPUT) fail('Generated output must be a local directory, not a symlink');
  let previous;
  try { previous = await readJSON(MANIFEST); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const canReuse = !args.includes('--force') && previous?.version === VERSION && previous.quality === quality;
  // Keep the existing manifest contract for the reader; songMobile is empty
  // because the old cropped song backgrounds are no longer rendered.
  const manifest = { version:VERSION, quality, sourceHashes:{}, images:{}, songMobile:{} };
  let reused = 0;
  for (const src of sources) {
    const source = await getSource(src);
    manifest.sourceHashes[src] = source.hash;
    if (canReuse && previous.sourceHashes?.[src] === source.hash) {
      try {
        await checkEntry(previous.images?.[src],source);
        manifest.images[src] = previous.images[src];
        reused++;
        console.log(`REUSE ${src}: ${manifest.images[src].variants.length} smaller variant(s)`);
        continue;
      } catch (error) { console.log(`REBUILD ${src}: ${error.message}`); }
    }
    manifest.images[src] = await makeSet(source,quality);
    const {width,height,variants} = manifest.images[src];
    console.log(`${variants.length ? 'READY' : 'KEEP '} ${src}: ${width}x${height}, ${variants.length} smaller variant(s)`);
  }
  // Write and verify new variants before publishing the manifest; only remove
  // obsolete files owned by this generator, never source artwork.
  for (const [src,result] of generated) {
    const file = local(src);
    try { if (sha(await fs.readFile(file)) === sha(result.bytes)) continue; }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    await writeAtomic(file,result.bytes);
  }
  await check(manifest);
  await writeAtomic(MANIFEST,JSON.stringify(manifest,null,2)+'\n');
  const keep = new Set(Object.values(manifest.images).flatMap(image=>image.variants.map(v=>v.src)));
  for (const entry of await fs.readdir(OUTPUT,{withFileTypes:true})) {
    if (entry.isFile() && variantName.test(entry.name) && !keep.has(`/responsive/${entry.name}`)) await fs.unlink(path.join(OUTPUT,entry.name));
  }
  const directory = await fs.mkdtemp(path.join(path.dirname(ROOT),'nevrida-responsive-review-'));
  await report(manifest,directory);
  console.log(`\nProcessed ${sources.length-reused} source(s), reused ${reused}; generated ${generated.size} variants. Original assets unchanged.`);
  console.log(`Review: ${path.join(directory,'comparison.html')}`);
  console.log('Next: npm run generate:responsive-images -- --check; npm run verify; inspect mobile and desktop. Commit src/data/responsive-images.generated.json and public/responsive/.');
}
main().catch(error=>{console.error(`STOP: ${error.message}`);process.exitCode=1;});
