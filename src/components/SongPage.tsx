import type { CSSProperties } from "react";
import type { Song } from "@/data/songs";
import type { Locale } from "@/data/i18n";
import { messages } from "@/data/i18n";
import artwork from "@/data/artwork.generated.json";
import sceneLayouts from "@/data/song-scene-layout.json";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { MusicLinks } from "./MusicLinks";
import { Lyrics } from "./Lyrics";
import "@/app/song-figma.css";

type Scene = { desktop?: string; mobile?: string };
const scenes: Partial<Record<string, Scene>> = artwork as Record<string, Scene>;

type SceneGeometry = (typeof sceneLayouts)["intro"]["desktop"];
type SceneMode = "desktop" | "mobile";
const layouts: Partial<Record<string, Record<SceneMode, SceneGeometry>>> = sceneLayouts;

/** Convert Figma reference-pixel coordinates to container-relative CSS lengths.
 * Image offsets are relative to the background rectangle (not the page).
 */
function sceneVariables(mode: SceneMode, geometry: SceneGeometry): Record<string, string> {
  const { x, y, width, height, imageX, imageY, imageWidth, imageHeight } = geometry;
  const length = (value: number) => `calc(${value} * var(--u))`;
  const prefix = `--scene-${mode}-`;
  return {
    [`${prefix}x`]: length(x),
    [`${prefix}y`]: length(y),
    [`${prefix}width`]: length(width),
    [`${prefix}height`]: length(height),
    [`${prefix}size`]: `${length(imageWidth)} ${length(imageHeight)}`,
    [`${prefix}position`]: `${length(imageX)} ${length(imageY)}`,
  };
}

/** The same content-driven, vertically extensible frame for every song and locale. */
export function SongPage({ song, locale }: { song: Song; locale: Locale }) {
  const scene = scenes[song.slug] ?? {};
  const layout = layouts[song.slug];
  if (!layout) throw new Error(`Missing Figma scene layout for ${song.slug}`);
  const titleLines = song.displayTitle.split("\n");
  const desktopArt = song.slug === "intro" ? "/figma/song/intro-forest.webp" : scene.desktop;
  const mobileArt = scene.mobile ?? desktopArt;
  const style = {
    ...sceneVariables("desktop", layout.desktop),
    ...sceneVariables("mobile", layout.mobile),
    "--song-scene-desktop": desktopArt ? `url("${desktopArt}")` : "none",
    "--song-scene-mobile": mobileArt ? `url("${mobileArt}")` : "none",
  } as CSSProperties;

  return (
    <div className="site-shell song-figma" data-song={song.slug} style={style}>
      <div className="song-figma__background" aria-hidden="true" />
      <SiteHeader locale={locale} slug={song.slug} figmaAssets />
      <main className="song-figma__main" id="main">
        <article className="song-figma__frame" data-title-layout={titleLines.length > 2 ? "extended" : undefined}>
          <div className="song-figma__number" aria-label={`${messages[locale].accessibility.number} ${song.number}`}>
            <span className="song-figma__number-digits">{song.number}</span>
          </div>
          <h1 className="song-figma__title" lang="be">
            {titleLines.map((line, index) => <span key={index}>{line}</span>)}
          </h1>
          <div className="song-figma__rule" aria-hidden="true" />
          <MusicLinks song={song} locale={locale} />
          <Lyrics content={song.lyrics} locale={locale} />
        </article>
      </main>
      <SiteFooter locale={locale} figmaAssets />
    </div>
  );
}
