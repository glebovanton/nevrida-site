import type { Song } from "@/data/songs";
import type { Locale } from "@/data/i18n";
import { messages } from "@/data/i18n";
import artwork from "@/data/artwork.generated.json";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { MusicLinks } from "./MusicLinks";
import { Lyrics } from "./Lyrics";
import { SongScene } from "./SongScene";
import "@/app/song-figma.css";

type Scene = { desktop?: string; mobile?: string; crop?: "left" };
const scenes: Record<string, Scene> = artwork as Record<string, Scene>;

/** The same content-driven, vertically extensible frame for every song and locale. */
export function SongPage({ song, locale }: { song: Song; locale: Locale }) {
  const scene = scenes[song.slug] ?? {};
  const titleLines = song.displayTitle.split("\n");

  return (
    <div className="site-shell song-figma" data-song={song.slug} data-scene-crop={scene.crop}>
      <div className="song-figma__background" aria-hidden="true">
        <SongScene slug={song.slug} desktop={scene.desktop} mobile={scene.mobile} crop={scene.crop} />
      </div>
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
