import type { CSSProperties } from "react";
import { platforms, type Platform, type Song } from "@/data/songs";
import { messages, type Locale } from "@/data/i18n";

// Native desktop SVG contains all six original 56.56px icons (749px viewBox).
// Crop only the icon area; names stay live, translated HTML and part of each link.
const iconWidth = 56.56;
const spriteWidth = 749;
const platformMeta: Record<Platform, { label: string; x: number }> = {
  yandexMusic: { label: "Yandex Music", x: 28 },
  appleMusic: { label: "Apple Music", x: 155.33 },
  spotify: { label: "Spotify", x: 283.46 },
  vkMusic: { label: "VK Music", x: 411 },
  itunes: { label: "iTunes", x: 538.46 },
  youtube: { label: "YouTube", x: 666 },
};
const localizedLabels: Record<Locale, Partial<Record<Platform, string>>> = {
  be: { yandexMusic: "Яндэкс Музыка", vkMusic: "VK Музыка" },
  ru: { yandexMusic: "Яндекс Музыка", vkMusic: "VK Музыка" },
  en: {},
};

export function MusicLinks({ song, locale }: { song: Song; locale: Locale }) {
  const t = messages[locale].music;
  return (
    <section className="song-figma__music" aria-label={t.heading}>
      <ul className="song-figma__music-icons">
        {platforms.map(platform => {
          const { label: defaultLabel, x } = platformMeta[platform];
          const label = localizedLabels[locale][platform] ?? defaultLabel;
          const url = song.releaseLinks[platform];
          const style = { "--icon-position": `${x / (spriteWidth - iconWidth) * 100}%` } as CSSProperties;
          const content = <>
            <span className="song-figma__music-icon" style={style} aria-hidden="true" />
            <span className="song-figma__music-label">{label}</span>
          </>;
          return <li key={platform}>
            {url ? <a className="song-figma__music-item" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${song.title}: ${label}`}>{content}</a> :
              <span className="song-figma__music-item" title={t.pending} aria-label={`${label}: ${t.pending}`}>{content}</span>}
          </li>;
        })}
      </ul>
      <div className="song-figma__music-more">
        {song.additionalLinks?.length ? song.additionalLinks.map(link => (
          <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a>
        )) : <span title={t.pending}>{t.other}</span>}
      </div>
    </section>
  );
}
