import type { CSSProperties } from "react";
import { platforms, type Platform, type Song } from "@/data/songs";
import { release } from "@/data/streaming";
import { messages, type Locale } from "@/data/i18n";

// Keep the Figma tile dimensions and original six sprite offsets. The KION
// tile is appended to the same sprite; visual order is controlled by platforms.
const sprite = { width: 877, height: 82, iconWidth: 56.56 };
const spriteStyle = {
  "--music-icon-width": sprite.iconWidth,
  "--music-sprite-size": `${sprite.width / sprite.iconWidth * 100}% ${sprite.height / sprite.iconWidth * 100}%`,
} as CSSProperties;
const platformMeta: Record<Platform, { label: string; x: number }> = {
  yandexMusic: { label: "Yandex Music", x: 28 },
  appleMusic: { label: "Apple Music", x: 155.33 },
  mtsMusic: { label: "KION Music", x: 794 },
  spotify: { label: "Spotify", x: 283.46 },
  vkMusic: { label: "VK Music", x: 411 },
  itunes: { label: "iTunes", x: 538.46 },
  youtube: { label: "YouTube", x: 666 },
};
const localizedLabels: Record<Locale, Partial<Record<Platform, string>>> = {
  be: { yandexMusic: "Яндэкс Музыка", vkMusic: "VK Музыка", mtsMusic: "КІОН Музыка" },
  ru: { yandexMusic: "Яндекс Музыка", vkMusic: "VK Музыка", mtsMusic: "КИОН Музыка" },
  en: {},
};

export function MusicLinks({ song, locale }: { song: Song; locale: Locale }) {
  const t = messages[locale].music;
  const additionalLinks = song.additionalLinks?.filter(link => link.url.trim()) ?? [];
  // When there are no extra track destinations, link to the album explicitly
  // rather than displaying a disabled "more" item or a misleading track link.
  const moreLinks = additionalLinks.length ? additionalLinks :
    release.albumHref ? [{ label: t.album, url: release.albumHref }] : [];

  return (
    <section className="song-figma__music" aria-label={t.heading}>
      <ul className="song-figma__music-icons" style={spriteStyle}>
        {platforms.map(platform => {
          const url = song.releaseLinks[platform]?.trim();
          if (!url) return null;
          const { label: defaultLabel, x } = platformMeta[platform];
          const label = localizedLabels[locale][platform] ?? defaultLabel;
          const style = { "--icon-position": `${x / (sprite.width - sprite.iconWidth) * 100}%` } as CSSProperties;
          return (
            <li key={platform}>
              <a className="song-figma__music-item" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${song.title}: ${label}`}>
                <span className="song-figma__music-icon" style={style} aria-hidden="true" />
                <span className="song-figma__music-label">{label}</span>
              </a>
            </li>
          );
        })}
      </ul>
      {moreLinks.length > 0 && (
        <div className="song-figma__music-more">
          {moreLinks.map(link => (
            <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a>
          ))}
        </div>
      )}
    </section>
  );
}
