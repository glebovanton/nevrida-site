import type { CSSProperties } from "react";
import { imageSrcSet, mobileMedia, responsiveSource, type ResponsiveSource } from "@/lib/responsive-images";
import styles from "./ResponsivePicture.module.scss";

type Props = {
  src: string;
  mobile?: string;
  /** Optional art-directed source, e.g. the visible region of a song scene. */
  mobileSource?: ResponsiveSource;
  sizes: string;
  mobileSizes?: string;
  className?: string;
  style?: CSSProperties;
  alt?: string;
  width?: number;
  height?: number;
  priority?: boolean;
};

/** Server-rendered native picture. Missing manifest entries use the original URL. */
export function ResponsivePicture({ src, mobile, mobileSource, sizes, mobileSizes = sizes, className,
  style, alt = "", width, height, priority = false }: Props) {
  const desktopImage = responsiveSource(src);
  const mobileImage = mobileSource ?? (mobile ? responsiveSource(mobile) : desktopImage);
  const desktopSet = imageSrcSet(desktopImage);
  const mobileSet = imageSrcSet(mobileImage);
  const mobileSrc = mobileSource?.src ?? mobile ?? src;
  const artDirected = Boolean(mobile || mobileSource || (desktopSet && mobileSizes !== sizes));
  const ratio = (image: ResponsiveSource) => `${image.width} / ${image.height}`;
  // The actual original aspect ratios (not rounded variant dimensions) keep
  // height:auto layouts stable, including distinct desktop/mobile Figma crops.
  const pictureStyle = { ...style,
    ...(desktopImage && { "--responsive-ratio-desktop": ratio(desktopImage) }),
    ...(mobileImage && { "--responsive-ratio-mobile": ratio(mobileImage) }),
  } as CSSProperties;

  return (
    <picture className={[styles.picture, className].filter(Boolean).join(" ")} style={pictureStyle}
      data-desktop-ratio={desktopImage ? "true" : undefined} data-mobile-ratio={mobileImage ? "true" : undefined}>
      {artDirected && <source media={mobileMedia} srcSet={mobileSet ?? mobileSrc}
        sizes={mobileSet ? mobileSizes : undefined} />}
      <img src={src} srcSet={desktopSet} sizes={desktopSet ? sizes : undefined}
        alt={alt} width={width} height={height} loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined} decoding="async" draggable="false" />
    </picture>
  );
}
