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
const VERSION = 1;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const readJSON = async file => JSON.parse(await fs.readFile(file, 'utf8'));
const kib = n => `${(n / 1024).toFixed(1)} KiB`;
const fail = message => { throw new Error(message); };
const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

// Explicit role allowlist. Scene paths come from the same data as SongPage.
const otherArt = [
  ...['book', 'polaroids'].flatMap(name => ['desktop', 'mobile'].map(mode => `/figma/home-v2/${name}-${mode}.webp`)),
  ...['hero-desktop', 'hero-mobile', 'art-1', 'art-2-desktop', 'art-2-mobile', 'art-3', 'art-4', 'book-left', 'book-right', 'finale-desktop', 'finale-mobile'].map(name => `/figma/tales-v2/${name}.webp`),
  '/figma/about/band.webp',
];
const validSource = src => /^\/artwork\/[a-z0-9-]+\.webp$/.test(src)
  || /^\/figma\/song\/(?:intro-forest|tsyabe-mala-scene)\.webp$/.test(src)
  || otherArt.includes(src);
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

function pipeline(source, crop, width) {
  let image = sharp(source.bytes);
  if (crop) image = image.extract({ left: crop.x, top: crop.y, width: crop.width, height: crop.height });
  if (width < (crop?.width ?? source.meta.width)) image = image.resize({ width, withoutEnlargement: true, kernel: sharp.kernel.lanczos3 });
  return image;
}

async function candidate(source, crop, width, quality, maxBytes) {
  const ref = await pipeline(source, crop, width).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const q of [...new Set([quality, Math.min(quality+5, 100), Math.min(quality+10, 100)])]) {
    const encoder = pipeline(source, crop, width);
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
    const src = `/responsive/${path.basename(source.src, '.webp')}-${crop ? 'mobile-crop-' : ''}${meta.width}w-${hash.slice(0,16)}.webp`;
    return { image: { src, width:meta.width, height:meta.height, bytes:bytes.length }, bytes, metrics, quality:q };
  }
  return null;
}

function retain(result) {
  generated.set(result.image.src, result);
  return result.image;
}

async function makeSet(source, quality, crop, minimumWidth = 0) {
  const original = { src: source.src, width: source.meta.width, height:source.meta.height, bytes:source.bytes.length };
  let largest = original;
  if (crop) {
    // Keep the full visible source resolution for high-DPR phones. Only the
    // invisible off-canvas pixels are discarded; no new visible crop.
    const result = await candidate(source, crop, crop.width, quality, source.bytes.length * (1-MIN_SAVINGS));
    if (!result) return null;
    largest = retain(result);
  }
  const variants = [];
  let budget = largest.bytes * (1-MIN_SAVINGS);
  // Descending widths, so every retained smaller candidate actually saves
  // bytes over the next larger one. Never upscale or keep dominated variants.
  for (const width of [...WIDTHS].reverse()) {
    if (width < minimumWidth || width >= largest.width || width > largest.width * .92 || budget < 12*1024) continue;
    const result = await candidate(source, crop, width, quality, budget);
    if (!result) continue;
    variants.unshift(retain(result));
    budget = result.image.bytes * (1-MIN_SAVINGS);
  }
  return { ...largest, variants };
}

// Exact visible source rectangle, derived from the same layout JSON as
// SongScene. A few source pixels of bleed prevent seams at fractional zoom.
function visibleCrop(meta, layout) {
  const { canvas, x, y, width, height, scaleX, scaleY, positionX, positionY } = layout;
  const fullW = width*scaleX, fullH = height*scaleY;
  const left = x + (width-fullW)*positionX, top = y + (height-fullH)*positionY;
  const bleed = 4;
  const x0 = Math.max(0, Math.floor((Math.max(0,x)-left)/fullW*meta.width)-bleed);
  const y0 = Math.max(0, Math.floor((Math.max(0,y)-top)/fullH*meta.height)-bleed);
  const x1 = Math.min(meta.width, Math.ceil((Math.min(canvas,x+width)-left)/fullW*meta.width)+bleed);
  const y1 = Math.min(meta.height, Math.ceil((y+height-top)/fullH*meta.height)+bleed);
  if (x1 <= x0 || y1 <= y0) fail('Invalid visible scene crop');
  return { x:x0, y:y0, width:x1-x0, height:y1-y0, sourceWidth:meta.width, sourceHeight:meta.height };
}

async function writeAtomic(file, data) {
  const temp = `${file}.tmp-${process.pid}`;
  try { await fs.writeFile(temp, data, { flag:'wx' }); await fs.rename(temp,file); }
  finally { await fs.rm(temp,{force:true}); }
}

async function report(manifest, directory) {
  const rows = Object.entries(manifest.images).flatMap(([src,image]) => image.variants.map(v => ({ original:src, label:'Responsive', v })));
  for (const entry of Object.values(manifest.songMobile)) {
    const { image, original, crop } = entry;
    rows.push(...[...image.variants,image].map(v => ({original,label:'Visible mobile scene',v,crop})));
  }
  const items = rows.map(({original,label,v,crop}) => {
    const result = generated.get(v.src);
    const before = sourceInfo.get(original);
    const pct = Math.round((1-v.bytes/before.bytes.length)*100);
    const url = src => escapeHTML(pathToFileURL(local(src)).href);
    const orig = url(original), after = url(v.src);
    const reference = crop ? `Crop ${crop.x},${crop.y} ${crop.width}x${crop.height} of ${crop.sourceWidth}x${crop.sourceHeight}; only off-canvas pixels removed.` : 'Full source, no crop.';
    const originalPreview = crop ? `<div class="crop" style="aspect-ratio:${crop.width}/${crop.height}"><img loading="lazy" src="${orig}" style="position:absolute;max-width:none;width:${crop.sourceWidth/crop.width*100}%;height:${crop.sourceHeight/crop.height*100}%;left:${-crop.x/crop.width*100}%;top:${-crop.y/crop.height*100}%"></div>` : `<img loading="lazy" src="${orig}">`;
    return `<section><h2>${escapeHTML(original)} — ${escapeHTML(label)}</h2><p>${reference} ${v.width}x${v.height} · ${kib(before.bytes.length)} → ${kib(v.bytes)} (−${pct}%) · Q${result.quality}, PSNR ${result.metrics.psnr}, SSIM ${result.metrics.ssim}</p><div class="pair"><figure><figcaption>Original · <a href="${orig}">full size</a></figcaption>${originalPreview}</figure><figure><figcaption>Generated · <a href="${after}">full size</a></figcaption><img loading="lazy" src="${after}"></figure></div></section>`;
  }).join('\n');
  await fs.writeFile(path.join(directory,'comparison.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nevrida responsive artwork</title><style>body{font:16px/1.5 system-ui;background:#191919;color:#eee;margin:24px}a{color:#acf}h2{font-size:16px;overflow-wrap:anywhere}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}figure{margin:0}img{display:block;width:100%;height:auto}.crop{position:relative;width:100%;overflow:hidden}section{border-top:1px solid #555;padding:16px 0}</style><h1>Nevrida responsive artwork</h1><p>Originals are unchanged. Compare the website itself at 360px and 1440px with multiple device pixel ratios before deployment. Cropped mobile scene files contain only the visible region plus bleed.</p>${items || '<p>No eligible variants.</p>'}</html>`);
}

async function check(manifest, sources, layouts, artwork) {
  if (manifest.version !== VERSION || !manifest.sourceHashes || !manifest.layoutHash || !manifest.images || !manifest.songMobile) fail('Generate responsive images first');
  if (manifest.layoutHash !== sha(Buffer.from(JSON.stringify(layouts))) || manifest.artworkHash !== sha(Buffer.from(JSON.stringify(artwork)))) fail('Scene layout or mapping changed; regenerate responsive images');
  if (Object.keys(manifest.sourceHashes).sort().join('\n') !== sources.join('\n')) fail('Artwork mapping changed; regenerate responsive images');
  for (const src of sources) {
    const source = await getSource(src);
    if (manifest.sourceHashes[src] !== source.hash) fail(`Source changed: ${src}; regenerate responsive images`);
    const entry = manifest.images[src];
    if (!entry || entry.src !== src || entry.width !== source.meta.width || entry.height !== source.meta.height || entry.bytes !== source.bytes.length || !Array.isArray(entry.variants)) fail(`Wrong source metadata: ${src}`);
  }
  for (const [slug,entry] of Object.entries(manifest.songMobile)) {
    const scene = artwork[slug];
    if (!scene || entry.original !== (scene.mobile ?? scene.desktop) || entry.layout !== (scene.crop ?? 'default')) fail(`Stale mobile scene: ${slug}`);
    const source = await getSource(entry.original);
    const expected = visibleCrop(source.meta,layouts[entry.layout].mobile);
    if (JSON.stringify(expected) !== JSON.stringify(entry.crop) || entry.image.width !== expected.width || entry.image.height !== expected.height) fail(`Wrong mobile crop: ${slug}`);
  }
  const variants = [...Object.values(manifest.images).flatMap(image=>image.variants), ...Object.values(manifest.songMobile).flatMap(({image})=>[...image.variants,image])];
  for (const v of variants) {
    if (!/^\/responsive\/[a-z0-9-]+-\d+w-[a-f0-9]{16}\.webp$/.test(v.src)) fail(`Unexpected generated path: ${v.src}`);
    const b = await fs.readFile(local(v.src));
    if (!v.src.endsWith(`-${sha(b).slice(0,16)}.webp`) || b.length !== v.bytes) fail(`Generated asset changed: ${v.src}`);
    const meta = await sharp(b).metadata();
    if (meta.width !== v.width || meta.height !== v.height) fail(`Wrong variant dimensions: ${v.src}`);
  }
  console.log(`OK: ${sources.length} original sources, ${variants.length} responsive references; no stale images.`);
}

async function main() {
  if ((await readJSON(path.join(ROOT,'package.json'))).name !== 'nevrida-site') fail('Expected nevrida-site repository');
  const args = process.argv.slice(2);
  if (args.includes('--help')) { console.log('Generate: npm run generate:responsive-images [-- --quality=90]\nVerify: npm run generate:responsive-images -- --check'); return; }
  if (args.some(arg => arg !== '--check' && !/^--quality=\d+$/.test(arg))) fail('Unknown option. See --help.');
  const quality = Number(args.find(a=>a.startsWith('--quality='))?.split('=')[1] ?? 90);
  if (!Number.isInteger(quality) || quality < 80 || quality > 100) fail('Quality must be 80–100');
  const artwork = await readJSON(path.join(ROOT,'src/data/artwork.generated.json'));
  const layouts = await readJSON(path.join(ROOT,'src/data/song-scene-layout.json'));
  const scenes = Object.entries(artwork).filter(([slug,scene])=>!slug.startsWith('_') && scene.desktop);
  const sources = [...new Set([...scenes.flatMap(([,scene])=>[scene.desktop,scene.mobile].filter(Boolean)),...otherArt])].sort();
  if (args.includes('--check')) return check(await readJSON(MANIFEST), sources, layouts, artwork);
  const manifest = { version:VERSION, layoutHash:sha(Buffer.from(JSON.stringify(layouts))), artworkHash:sha(Buffer.from(JSON.stringify(artwork))), sourceHashes:{}, images:{}, songMobile:{} };
  const minimumWidths = new Map();
  for (const [,scene] of scenes) {
    const layout = layouts[scene.crop ?? 'default'];
    if (!layout) fail(`Unknown layout: ${scene.crop}`);
    for (const [mode,src,viewport] of [['desktop',scene.desktop,900],['mobile',scene.mobile ?? scene.desktop,320]]) {
      const source = await getSource(src);
      const l = layout[mode];
      const width = Math.max(l.width*l.scaleX,l.height*l.scaleY*source.meta.width/source.meta.height) / l.canvas * viewport;
      minimumWidths.set(src, Math.min(minimumWidths.get(src) ?? Infinity, width*.75));
    }
  }
  for (const src of sources) {
    const source = await getSource(src);
    manifest.sourceHashes[src] = source.hash;
    manifest.images[src] = await makeSet(source,quality,undefined,minimumWidths.get(src) ?? 0);
    const {width,height,variants} = manifest.images[src];
    console.log(`${variants.length ? 'READY' : 'KEEP '} ${src}: ${width}x${height}, ${variants.length} smaller variant(s)`);
  }
  for (const [slug,scene] of scenes) {
    const original = scene.mobile ?? scene.desktop;
    const layout = scene.crop ?? 'default';
    if (!layouts[layout]) fail(`Unknown layout: ${layout}`);
    const source = await getSource(original);
    const crop = visibleCrop(source.meta,layouts[layout].mobile);
    const image = await makeSet(source,quality,crop);
    if (!image) { console.log(`KEEP  mobile ${slug}: full scene retained`); continue; }
    manifest.songMobile[slug] = { original,layout,crop,image };
    console.log(`READY mobile ${slug}: ${crop.sourceWidth}x${crop.sourceHeight} -> visible ${crop.width}x${crop.height}, ${kib(source.bytes.length)} -> ${kib(image.bytes)}`);
  }
  // Write immutable, content-addressed variants before the manifest. Old
  // variants remain valid until the new manifest is committed; never delete
  // anything outside this script's own generated-file naming convention.
  await fs.mkdir(OUTPUT,{recursive:true});
  if (await fs.realpath(OUTPUT) !== OUTPUT) fail('Generated output must be a local directory, not a symlink');
  for (const [src,result] of generated) {
    const file = local(src);
    try { if (sha(await fs.readFile(file)) === sha(result.bytes)) continue; }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    await writeAtomic(file,result.bytes);
  }
  // Verify new files and source hashes before publishing references.
  await check(manifest,sources,layouts,artwork);
  await writeAtomic(MANIFEST,JSON.stringify(manifest,null,2)+'\n');
  for (const entry of await fs.readdir(OUTPUT,{withFileTypes:true})) {
    if (entry.isFile() && /^[a-z0-9-]+-\d+w-[a-f0-9]{16}\.webp$/.test(entry.name) && !generated.has(`/responsive/${entry.name}`)) await fs.unlink(path.join(OUTPUT,entry.name));
  }
  const directory = await fs.mkdtemp(path.join(path.dirname(ROOT),'nevrida-responsive-review-'));
  await report(manifest,directory);
  console.log(`\nGenerated ${generated.size} variants; original assets unchanged.`);
  console.log(`Review: ${path.join(directory,'comparison.html')}`);
  console.log('Next: npm run generate:responsive-images -- --check; npm run verify; inspect mobile and desktop. Commit src/data/responsive-images.generated.json and public/responsive/.');
}
main().catch(error=>{console.error(`STOP: ${error.message}`);process.exitCode=1;});
