import manifest from "@/data/responsive-images.generated.json";

export type ImageVariant = { src: string; width: number; height: number; bytes: number };
export type ResponsiveSource = ImageVariant & { variants: ImageVariant[] };
export type SceneCrop = { x: number; y: number; width: number; height: number; sourceWidth: number; sourceHeight: number };
type MobileScene = { original: string; layout: string; crop: SceneCrop; image: ResponsiveSource };
type Manifest = { version: number; images: Record<string, ResponsiveSource>; songMobile: Record<string, MobileScene> };
const data: Manifest = manifest;

export const mobileMedia = "(max-width: 899px)";

export function responsiveSource(src: string): ResponsiveSource | undefined {
  return data.images[src];
}

export function mobileSceneSource(slug: string, original: string, layout: string) {
  const entry = data.songMobile[slug];
  return entry?.original === original && entry.layout === layout ? entry : undefined;
}

export function imageSrcSet(image: ResponsiveSource | undefined) {
  return image?.variants.length
    ? [...image.variants, image].map(({ src, width }) => `${src} ${width}w`).join(", ")
    : undefined;
}
