import type { Song } from "./songs";

/** Artist-level streaming destinations supplied by the band (not per-song release links). */
export const streaming = [
  { id: "youtube", label: "YouTube", href: "https://www.youtube.com/@nevridaland/releases", icon: "youtube" },
  { id: "yandex", label: "Яндекс Музыка", href: "https://music.yandex.by/artist/11122604", icon: "yandexMusic" },
  { id: "apple", label: "Apple Music", href: "https://music.apple.com/ru/artist/nevrida/1557137102", icon: "appleMusic" },
  { id: "spotify", label: "Spotify", href: "https://open.spotify.com/artist/5dzQUl1rpFFyUtEKEWP8zu", icon: "spotify" },
  { id: "vk", label: "VK Музыка", href: "https://vk.ru/artist/2136024597768909749", icon: "vkMusic" },
  { id: "mts", label: "МТС Музыка", href: "https://music.mts.ru/artist/11122604", icon: "mtsMusic" },
] as const;


/** Release-day URL registry. Artist profiles above are separate from release URLs.
 * Supply the real whole-album URL and each song's platform URLs here on release day.
 * Empty URLs are deliberately not published as links. Keep existing QR slugs unchanged.
 */
type SongRelease = Pick<Song, "releaseLinks" | "additionalLinks">;

export const release = {
  albumHref: "", // Replace with the official whole-album or multi-platform smart link.
  bookHref: "https://oz.by/books/more101507109.html?srsltid=AY6E962vtUGyEDLimYUxMDBjuNruSuiKUqCFF8XaFIfJtTso2Dp3z3kc", // Replace with the book product URL when available.
  songs: {
    intro: { releaseLinks: {} },
    "zabiary-miane": { releaseLinks: {} },
    "taverna-dlya-syabrou": { releaseLinks: {} },
    kalyhanka: { releaseLinks: {} },
    "tsyabe-mala": { releaseLinks: {} },
    "vouchaya-krou": { releaseLinks: {} },
    zhahi: { releaseLinks: {} },
    "ty-geta-ya": { releaseLinks: {} },
  },
} satisfies { albumHref: string; bookHref: string; songs: Record<string, SongRelease> };
