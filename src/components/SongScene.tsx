import type { CSSProperties } from "react";
import layouts from "@/data/song-scene-layout.json";
import { mobileSceneSource, responsiveSource, type SceneCrop } from "@/lib/responsive-images";
import { ResponsivePicture } from "./ResponsivePicture";

type Layout = (typeof layouts)["default"]["desktop"];
type Mode = "desktop" | "mobile";

function sceneGeometry(layout: Layout, mode: Mode, src: string, crop?: SceneCrop) {
  const { canvas, maxCanvas, x, y, width, height, scaleX, scaleY, positionX, positionY } = layout;
  const fullW = width * scaleX;
  const fullH = height * scaleY;
  const cropX = crop ? crop.x / crop.sourceWidth : 0;
  const cropY = crop ? crop.y / crop.sourceHeight : 0;
  const w = fullW * (crop ? crop.width / crop.sourceWidth : 1);
  const h = fullH * (crop ? crop.height / crop.sourceHeight : 1);
  // background-position:p% is (box - image) * p. Moving the cropped
  // origin by its source offset preserves the exact original painted area.
  const imageX = (width - fullW) * positionX + fullW * cropX;
  const imageY = (height - fullH) * positionY + fullH * cropY;
  const cqw = (value: number) => `${value / canvas * 100}cqw`;
  const values = { x, y, width, height, "image-x": imageX, "image-y": imageY, "image-width": w, "image-height": h };
  const variables = Object.fromEntries(Object.entries(values).map(([key, value]) => [`--scene-${mode}-${key}`, cqw(value)]));
  const original = responsiveSource(src);
  const ratio = crop ? crop.width / crop.height : original ? original.width / original.height : 0;
  // Account for both axes: some Figma scenes stretch the art vertically.
  // Never claim that a zoomed image occupies just 100vw.
  const factor = Math.max(w, h * ratio) / canvas;
  const sizes = `min(${Math.ceil(factor * 10000) / 100}vw, ${Math.ceil(factor * maxCanvas)}px)`;
  return { variables, sizes };
}

export function SongScene({ slug, desktop, mobile, crop }: { slug: string; desktop?: string; mobile?: string; crop?: "left" }) {
  if (!desktop) return null;
  const layoutName = crop ?? "default";
  const layout = layouts[layoutName];
  const mobilePath = mobile ?? desktop;
  const optimizedMobile = mobileSceneSource(slug, mobilePath, layoutName);
  const d = sceneGeometry(layout.desktop, "desktop", desktop);
  const m = sceneGeometry(layout.mobile, "mobile", mobilePath, optimizedMobile?.crop);
  return <ResponsivePicture className="song-figma__scene" src={desktop} mobile={mobilePath}
    mobileSource={optimizedMobile?.image} sizes={d.sizes} mobileSizes={m.sizes}
    style={{ ...d.variables, ...m.variables } as CSSProperties} priority />;
}
